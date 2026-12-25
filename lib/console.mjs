import { statSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import {
  configPath,
  readConfig,
  scanTemplateFolder,
  writeJsonAtomic,
} from './customization.mjs'
import {
  getTeam,
  isValidSessionId,
  isValidTeamId,
  listTeams,
  resolveSessionCwd,
} from './teams.mjs'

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
  sendJson(res, 200, { ok: true, config, templates: scanTemplateFolder(config.templateFolder) })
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
  sendJson(res, 200, { ok: true, sessionId, workspace: root, teams })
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
    if (has('customInstructions')) {
      if (typeof body.customInstructions !== 'string') throw new HttpError(400, 'customInstructions 必须是字符串')
      if (body.customInstructions.length > 8000) throw new HttpError(400, '自定义指引最多 8000 个字符')
      next.customInstructions = body.customInstructions
    }
    if (has('templateFolder')) {
      next.templateFolder = validateTemplateFolder(body.templateFolder)
    }
    await writeJsonAtomic(configPath(), next)
    return next
  })
  sendJson(res, 200, { ok: true, config: saved })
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
      add('/config', handleConfig)
      add('/teams', (req, res) => handleTeams(ctx, req, res))
      add('/team', (req, res) => handleTeam(ctx, req, res))
      return () => {
        for (const dispose of disposers.reverse()) {
          try { dispose() } catch {}
        }
      }
    }, 'dsh-engine-mode console routes')
  })
}
