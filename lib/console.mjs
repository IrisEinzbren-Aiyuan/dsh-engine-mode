import { readFileSync, statSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import {
  configPath,
  environmentPath,
  levelFromTier,
  logFilePath,
  readConfig,
  scanTemplateFolder,
  strictnessFromReviewLevel,
  writeJsonAtomic,
} from './customization.mjs'
import { getLogger } from './logger.mjs'
import {
  getTeam,
  isValidSessionId,
  isValidTeamId,
  listTeams,
  readMembers,
  resolveSessionCwd,
} from './teams.mjs'
import {
  checkForUpdate,
  fetchLatestRelease,
  installUpdate,
  pickUpdateAsset,
  readCurrentVersion,
} from './update.mjs'

export const name = 'dsh-engine-mode-console'

const API_BASE = '/engine-mode-console/api'
const MAX_CONFIG_BODY = 64 * 1024
const MAX_TEMPLATE_FOLDER = 2000

let mutationQueue = Promise.resolve()
function enqueue(task) {
  const run = mutationQueue.then(task, task)
  mutationQueue = run.catch(() => {})
  return run
}

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
    ...extraHeaders,
  })
  res.end(body)
}

function assertSameOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return
  let parsed
  try { parsed = new URL(origin) } catch { throw new HttpError(403, '请求来源无效') }
  const host = String(req.headers.host || '')
  if (!host || parsed.host !== host) throw new HttpError(403, '已拒绝跨来源请求')
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let tooLarge = false
    req.on('data', (chunk) => {
      if (tooLarge) return
      size += chunk.length
      if (size > maxBytes) { tooLarge = true; chunks.length = 0; return }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (tooLarge) { reject(new HttpError(413, '请求内容过大')); return }
      const text = Buffer.concat(chunks).toString('utf8')
      if (!text.trim()) { resolve({}); return }
      try {
        const value = JSON.parse(text)
        if (!value || typeof value !== 'object' || Array.isArray(value)) { reject(new HttpError(400, '请求体必须是 JSON 对象')); return }
        resolve(value)
      } catch { reject(new HttpError(400, '请求体不是有效的 JSON')) }
    })
    req.on('error', () => reject(new HttpError(400, '读取请求失败')))
  })
}

function methodNotAllowed(req, res, allow) {
  if (req.method === allow || (allow === 'GET' && req.method === 'HEAD')) return false
  sendJson(res, 405, { ok: false, error: 'Method not allowed' }, { allow })
  return true
}

function validateTemplateFolder(value) {
  if (typeof value !== 'string') throw new HttpError(400, 'templateFolder 必须是字符串')
  const folder = value.trim()
  if (!folder) return ''
  if (folder.length > MAX_TEMPLATE_FOLDER) throw new HttpError(400, '模板文件夹路径过长（最多 ' + MAX_TEMPLATE_FOLDER + ' 个字符）')
  if (!isAbsolute(folder)) throw new HttpError(400, '模板文件夹必须是绝对路径')
  let stat
  try { stat = statSync(folder) } catch { throw new HttpError(400, '模板文件夹不存在：' + folder) }
  if (!stat.isDirectory()) throw new HttpError(400, '模板文件夹路径不是目录：' + folder)
  return folder
}

async function handleState(ctx, req, res) {
  if (methodNotAllowed(req, res, 'GET')) return
  const config = await readConfig()
  sendJson(res, 200, {
    ok: true,
    version: readCurrentVersion(),
    config,
    templates: scanTemplateFolder(config.templateFolder),
    logFile: logFilePath(),
    environmentFile: environmentPath(),
  })
}

// Read the tail of the run log for debugging in the console.
function handleLogs(req, res) {
  if (methodNotAllowed(req, res, 'GET')) return
  const url = new URL(req.url || '/', 'http://dsh.internal')
  const requested = Number.parseInt(url.searchParams.get('lines') || '300', 10)
  const lines = Math.min(2000, Math.max(1, Number.isFinite(requested) ? requested : 300))
  const file = logFilePath()
  let content = ''
  try {
    const text = readFileSync(file, 'utf8')
    content = text.split(/\r?\n/).slice(-lines).join('\n')
  } catch {
    content = ''
  }
  sendJson(res, 200, { ok: true, file, lines, content })
}

// Resolve the current session's workspace once for both team routes.
async function teamContext(ctx, req) {
  const url = new URL(req.url || '/', 'http://dsh.internal')
  const sessionId = url.searchParams.get('sessionId')
  if (!isValidSessionId(sessionId)) throw new HttpError(400, 'sessionId 缺失或格式不正确')
  const clientCwd = url.searchParams.get('cwd') || undefined
  const root = await resolveSessionCwd(ctx, sessionId, clientCwd)
  if (!root) throw new HttpError(400, '无法解析当前会话的工作区')
  return { sessionId, root, url }
}

// List the workspace's teams for the right-sidebar visualization.
async function handleTeams(ctx, req, res) {
  if (methodNotAllowed(req, res, 'GET')) return
  const { sessionId, root } = await teamContext(ctx, req)
  const teams = await listTeams(root)
  const members = await readMembers(root)
  sendJson(res, 200, { ok: true, sessionId, workspace: root, teams, members })
}

// Read one team's roster, artifacts and inter-member messages.
async function handleTeam(ctx, req, res) {
  if (methodNotAllowed(req, res, 'GET')) return
  const { sessionId, root, url } = await teamContext(ctx, req)
  const teamId = url.searchParams.get('teamId')
  if (!isValidTeamId(teamId)) throw new HttpError(400, 'teamId 缺失或格式不正确')
  const team = await getTeam(root, teamId)
  if (!team) throw new HttpError(404, '未找到该小队')
  sendJson(res, 200, { ok: true, sessionId, team })
}

async function handleConfig(req, res) {
  if (methodNotAllowed(req, res, 'POST')) return
  assertSameOrigin(req)
  const body = await readJsonBody(req, MAX_CONFIG_BODY)
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key)
  const saved = await enqueue(async () => {
    const next = { ...(await readConfig()) }
    if (has('intentGuard')) {
      if (typeof body.intentGuard !== 'boolean') throw new HttpError(400, 'intentGuard 必须是布尔值')
      next.intentGuard = body.intentGuard
    }
    if (has('reviewLoop')) {
      if (typeof body.reviewLoop !== 'boolean') throw new HttpError(400, 'reviewLoop 必须是布尔值')
      next.reviewLoop = body.reviewLoop
    }
    if (has('reviewStrictness')) {
      const n = Number(body.reviewStrictness)
      if (!Number.isInteger(n) || n < 1 || n > 4) throw new HttpError(400, 'reviewStrictness 必须是 1-4 的整数')
      next.reviewStrictness = n
    }
    if (has('reviewLevel')) {
      const n = Number(body.reviewLevel)
      if (!Number.isInteger(n) || n < 0 || n > 3) throw new HttpError(400, 'reviewLevel 必须是 0-3 的整数')
      next.reviewLevel = n
      next.reviewLoop = n > 0
      next.reviewStrictness = strictnessFromReviewLevel(n) || next.reviewStrictness
    }
    if (has('customInstructions')) {
      if (typeof body.customInstructions !== 'string') throw new HttpError(400, 'customInstructions 必须是字符串')
      if (body.customInstructions.length > 8000) throw new HttpError(400, '自定义指引最多 8000 个字符')
      next.customInstructions = body.customInstructions
    }
    if (has('templateFolder')) {
      next.templateFolder = validateTemplateFolder(body.templateFolder)
    }
    if (has('autoUpdate')) {
      if (typeof body.autoUpdate !== 'boolean') throw new HttpError(400, 'autoUpdate 必须是布尔值')
      next.autoUpdate = body.autoUpdate
    }
    if (has('logEnabled')) {
      if (typeof body.logEnabled !== 'boolean') throw new HttpError(400, 'logEnabled 必须是布尔值')
      next.logEnabled = body.logEnabled
    }
    if (has('logLevel')) {
      const level = String(body.logLevel)
      if (!['debug', 'info', 'warn', 'error'].includes(level)) throw new HttpError(400, 'logLevel 必须是 debug/info/warn/error')
      next.logLevel = level
    }
    if (has('logTier')) {
      const n = Number(body.logTier)
      if (!Number.isInteger(n) || n < 0 || n > 4) throw new HttpError(400, 'logTier 必须是 0-4 的整数')
      next.logTier = n
      next.logEnabled = n > 0
      next.logLevel = levelFromTier(n)
    }
    if (has('logConsole')) {
      if (typeof body.logConsole !== 'boolean') throw new HttpError(400, 'logConsole 必须是布尔值')
      next.logConsole = body.logConsole
    }
    await writeJsonAtomic(configPath(), next)
    return next
  })
  try {
    const log = getLogger()
    log.setEnabled(saved.logEnabled)
    log.setLevel(saved.logLevel)
    log.setConsole(saved.logConsole)
    log.info('console', '配置已保存', { intentGuard: saved.intentGuard, reviewLevel: saved.reviewLevel, reviewLoop: saved.reviewLoop, logTier: saved.logTier, logEnabled: saved.logEnabled, logLevel: saved.logLevel, logConsole: saved.logConsole })
  } catch { /* logging must not break config save */ }
  sendJson(res, 200, { ok: true, config: saved })
}

const UPDATE_CACHE_MS = 10 * 60 * 1000
let updateCache = { at: 0, value: null }

// Compare the installed version against the latest GitHub release. Cached for
// ten minutes so opening the console does not hammer the public API.
async function buildUpdateStatus({ force = false } = {}) {
  const now = Date.now()
  if (!force && updateCache.value && now - updateCache.at < UPDATE_CACHE_MS) return updateCache.value
  const current = readCurrentVersion()
  try {
    const info = await checkForUpdate({ current })
    const value = {
      current, latest: info.latest, tag: info.tag, name: info.name, htmlUrl: info.htmlUrl,
      publishedAt: info.publishedAt, notes: info.notes, updateAvailable: info.updateAvailable,
      changeType: info.changeType || null, checkedAt: new Date().toISOString(), error: null,
    }
    updateCache = { at: now, value }
    return value
  } catch (error) {
    return {
      current, latest: null, updateAvailable: false, changeType: null,
      checkedAt: new Date().toISOString(), error: String(error?.message || error).slice(0, 300),
    }
  }
}

// GET status: current vs latest release, staged package, update availability.
async function handleUpdate(req, res) {
  if (methodNotAllowed(req, res, 'GET')) return
  const url = new URL(req.url || '/', 'http://dsh.internal')
  const force = url.searchParams.get('force') === '1'
  const status = await buildUpdateStatus({ force })
  const config = await readConfig()
  sendJson(res, 200, { ok: true, autoUpdate: !!config.autoUpdate, ...status })
}

// POST update: download + install. Before overwriting the installed plugin
// directory the current version is archived under plugin-backups/ (so an older
// preset generation stays recoverable), then the installer body and any old
// packages under updates/ are deleted. A DSH restart is required to load the
// new code.
async function handleUpdateApply(req, res) {
  if (methodNotAllowed(req, res, 'POST')) return
  assertSameOrigin(req)
  const info = await checkForUpdate({ current: readCurrentVersion() })
  if (!info.updateAvailable) {
    sendJson(res, 200, { ok: true, updateAvailable: false, applied: false, current: info.current, latest: info.latest, message: '已是最新版本' })
    return
  }
  let asset = info.asset
  if (!asset) {
    const release = await fetchLatestRelease({})
    asset = pickUpdateAsset(release.assets)
  }
  if (!asset) throw new HttpError(404, '该版本发布未提供可下载的更新包')
  let result
  try {
    result = await installUpdate(asset, { version: info.latest })
  } catch (error) {
    throw new HttpError(502, '安装更新失败：' + String(error?.message || error).slice(0, 200))
  }
  updateCache = { at: 0, value: null }
  sendJson(res, 200, {
    ok: true, updateAvailable: true, applied: true, current: info.current, latest: info.latest,
    changeType: info.changeType || null, files: result.files, removed: result.removed,
    backup: result.backup || null,
    message: '已安装更新到 v' + info.latest +
      (result.backup ? '（旧版本已备份到 plugin-backups，可用于回退）' : '') +
      '，请重启/重载 DSH 后生效',
  })
}

export function apply(ctx) {
  ctx.inject(['webServer'], (host) => {
    host.effect(() => {
      const webServer = host.webServer
      const disposers = []
      const add = (path, handler) => {
        const dispose = webServer.register({
          kind: 'exact',
          path: API_BASE + path,
          handler: async (req, res) => {
            try {
              await handler(req, res)
            } catch (error) {
              const status = error instanceof HttpError ? error.status : 500
              const message = error instanceof HttpError ? error.message : '服务器内部错误：' + String(error?.message || error).slice(0, 300)
              if (!res.headersSent) sendJson(res, status, { ok: false, error: message })
              else try { res.end() } catch {}
            }
          },
        })
        if (typeof dispose === 'function') disposers.push(dispose)
      }
      add('/state', (req, res) => handleState(ctx, req, res))
      add('/logs', handleLogs)
      add('/config', handleConfig)
      add('/teams', (req, res) => handleTeams(ctx, req, res))
      add('/team', (req, res) => handleTeam(ctx, req, res))
      add('/update', (req, res) => handleUpdate(req, res))
      add('/update/download', handleUpdateApply)
      add('/update/apply', handleUpdateApply)
      // When the operator enabled auto-update, actually install the newest release
      // in the background (once per host start) and clean up staged installers.
      void (async () => {
        try {
          const config = await readConfig()
          if (!config.autoUpdate) return
          const status = await buildUpdateStatus({ force: true })
          if (status.updateAvailable) {
            const release = await fetchLatestRelease({})
            const asset = pickUpdateAsset(release.assets)
            if (asset) { await installUpdate(asset, { version: status.latest }); updateCache = { at: 0, value: null } }
          }
        } catch { /* offline or rate-limited: ignore, surface on next manual check */ }
      })()
      return () => {
        for (const dispose of disposers.reverse()) {
          try { dispose() } catch {}
        }
      }
    }, 'dsh-engine-mode console routes')
  })
}
