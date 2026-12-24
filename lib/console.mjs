import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  PLUGIN_ROOT,
  PROFILE_KINDS,
  catalogPath,
  configPath,
  listProfiles,
  newProfileId,
  profilePath,
  profilesDir,
  readCatalog,
  readConfig,
  sourcesDir,
  writeJsonAtomic,
} from './customization.mjs'

const execFileAsync = promisify(execFile)

export const name = 'dsh-engine-mode-console'

const API_BASE = '/engine-mode-console/api'
const MAX_CONFIG_BODY = 64 * 1024
const MAX_UPLOAD_BODY = 32 * 1024 * 1024
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024
const PROFILE_ID = /^[a-z0-9][a-z0-9-]{2,80}$/
const PROFILE_SCRIPTS = {
  format: {
    '.docx': 'skills/document-format-studio/scripts/docx_profile.py',
    '.pdf': 'skills/document-format-studio/scripts/pdf_profile.py',
  },
  style: {
    '.txt': 'skills/writing-style-studio/scripts/style_profile.py',
    '.md': 'skills/writing-style-studio/scripts/style_profile.py',
    '.docx': 'skills/writing-style-studio/scripts/style_profile.py',
    '.pdf': 'skills/writing-style-studio/scripts/style_profile.py',
  },
}
const ALLOWED_EXTENSIONS = {
  format: ['.docx', '.pdf'],
  style: ['.txt', '.md', '.docx', '.pdf'],
}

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

function cleanText(value, label, maxLength) {
  if (typeof value !== 'string') throw new HttpError(400, label + ' 必须是字符串')
  const text = value.trim()
  if (!text) throw new HttpError(400, label + ' 不能为空')
  if (text.length > maxLength) throw new HttpError(400, label + ' 过长（最多 ' + maxLength + ' 个字符）')
  return text
}

function describePythonError(error) {
  const stdout = String(error?.stdout || '').trim()
  const stderr = String(error?.stderr || '').trim()
  const lines = (stderr || stdout).split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const last = lines.length ? lines[lines.length - 1] : ''
  try {
    const parsed = JSON.parse(last)
    if (parsed && typeof parsed.error === 'string') return parsed.error.slice(0, 600)
  } catch {}
  if (last) return last.slice(0, 600)
  return String(error?.message || '蒸馏脚本执行失败').slice(0, 600)
}

async function runPython(args) {
  const candidates = []
  if (process.env.DSH_ENGINE_PYTHON && process.env.DSH_ENGINE_PYTHON.trim()) candidates.push(process.env.DSH_ENGINE_PYTHON.trim())
  candidates.push('python', 'python3')
  let lastMissing
  for (const candidate of candidates) {
    try {
      return await execFileAsync(candidate, args, {
        cwd: PLUGIN_ROOT,
        windowsHide: true,
        timeout: 120000,
        maxBuffer: 8 * 1024 * 1024,
      })
    } catch (error) {
      if (error && error.code === 'ENOENT') { lastMissing = error; continue }
      throw new HttpError(422, '模板蒸馏失败：' + describePythonError(error))
    }
  }
  throw new HttpError(500, '未找到 Python 解释器（可设置环境变量 DSH_ENGINE_PYTHON）' + (lastMissing ? '：' + lastMissing.message : ''))
}

function summarizeProfile(kind, profile) {
  if (kind === 'format') {
    const count = (value) => Array.isArray(value) ? value.length : (value && typeof value === 'object' ? Object.keys(value).length : 0)
    return { styles: count(profile?.styles), sections: count(profile?.sections) }
  }
  const metrics = profile && profile.metrics ? profile.metrics : {}
  const round = (value) => typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 10) / 10 : null
  return {
    characters: typeof metrics.characters === 'number' ? metrics.characters : null,
    sentences: metrics.sentences && typeof metrics.sentences.count === 'number' ? metrics.sentences.count : null,
    meanSentenceLength: round(metrics.sentences && metrics.sentences.mean),
    meanParagraphLength: round(metrics.paragraphLength && metrics.paragraphLength.mean),
  }
}

function getService(ctx, name) {
  try {
    const value = typeof ctx.get === 'function' ? ctx.get(name) : undefined
    if (value !== undefined) return value
  } catch {}
  return ctx ? ctx[name] : undefined
}

function llmRoute(ctx) {
  const llm = getService(ctx, 'llm')
  const defaultModel = getService(ctx, 'agentDefaultModel')
  let selection
  try { selection = defaultModel && typeof defaultModel.currentSelection === 'function' ? defaultModel.currentSelection() : undefined } catch {}
  if (!llm || typeof llm.stream !== 'function' || !selection || typeof selection.provider !== 'string' || typeof selection.model !== 'string') return null
  return {
    llm,
    provider: selection.provider,
    model: selection.model,
    reasoningEffort: typeof selection.reasoningEffort === 'string' ? selection.reasoningEffort : undefined,
  }
}

function llmInfo(ctx) {
  const route = llmRoute(ctx)
  return route
    ? { available: true, provider: route.provider, model: route.model, ...(route.reasoningEffort ? { reasoningEffort: route.reasoningEffort } : {}) }
    : { available: false }
}

function parseModelJson(text) {
  let cleaned = String(text || '').trim()
  const fenced = cleaned.match(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i)
  if (fenced) cleaned = fenced[1].trim()
  const first = cleaned.indexOf('{')
  const last = cleaned.lastIndexOf('}')
  if (first >= 0 && last > first) cleaned = cleaned.slice(first, last + 1)
  let parsed
  try { parsed = JSON.parse(cleaned) } catch (error) { throw new HttpError(502, '模型蒸馏输出不是有效 JSON：' + String(error?.message || error).slice(0, 200)) }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new HttpError(502, '模型蒸馏输出必须是 JSON 对象')
  if (Buffer.byteLength(JSON.stringify(parsed), 'utf8') > 32000) throw new HttpError(502, '模型蒸馏输出超过 32 KB 限制')
  return parsed
}

async function callDistillModel(ctx, system, userText) {
  const route = llmRoute(ctx)
  if (!route) throw new HttpError(503, '当前部署没有可用的默认模型或 LLM 服务，无法使用模型蒸馏；请在 DSH 模型设置中配置默认模型，或关闭“使用模型增强蒸馏”')
  const options = {
    provider: route.provider,
    model: route.model,
    system,
    messages: [{ role: 'user', content: [{ type: 'text', text: userText }] }],
    maxTokens: 1800,
  }
  if (route.reasoningEffort) options.reasoningEffort = route.reasoningEffort
  let text = ''
  let finish = null
  try {
    for await (const chunk of route.llm.stream(options)) {
      if (chunk && chunk.type === 'text-delta' && typeof chunk.text === 'string') text += chunk.text
      else if (chunk && chunk.type === 'finish') finish = chunk.reason || null
    }
  } catch (error) {
    throw new HttpError(502, '模型蒸馏调用失败：' + String(error?.message || error).slice(0, 400))
  }
  if (finish && finish.kind === 'error') throw new HttpError(502, '模型蒸馏失败：' + String(finish.failure?.message || finish.failure?.code || '未知错误').slice(0, 400))
  if (finish && finish.kind === 'aborted') throw new HttpError(504, '模型蒸馏已中止')
  if (!text.trim()) throw new HttpError(502, '模型蒸馏返回为空')
  return { provider: route.provider, model: route.model, text }
}

async function buildModelDistillation(ctx, kind, name, profile, source) {
  const compactProfile = (value, limit) => {
    const text = JSON.stringify(value)
    return text.length > limit ? text.slice(0, limit) + '...(truncated)' : text
  }
  let system
  let userText
  if (kind === 'format') {
    const payload = {
      name,
      formatKind: profile.kind || 'docx-ooxml',
      summary: summarizeProfile('format', profile),
      docDefaults: profile.docDefaults,
      sections: profile.sections,
      styles: profile.styles,
      styleUsage: profile.styleUsage,
      note: profile.note,
    }
    system = '你是论文格式蒸馏专家。请依据从模板文件提取的格式/版面数据，总结可供论文排版与写作参考的版式规范。只输出一个合法 JSON 对象，不要 markdown 代码块或任何额外文字。默认使用简体中文（模板为其他语言时跟随模板）。不要编造提取数据中不存在的规则；无法确定时写入 warnings。输出字段：overview(string)、typographyRules(string[])、layoutRules(string[])、structureRules(string[])、warnings(string[])。'
    userText = '模板名称：' + name + '\n以下是提取到的格式/版面数据（JSON，可能截断）：\n' + compactProfile(payload, 16000)
  } else {
    const extracted = await runPython([join(PLUGIN_ROOT, PROFILE_SCRIPTS.style['.txt']), 'extract', source, '--max-chars', '8000'])
    let sample = ''
    try { sample = JSON.parse(String(extracted?.stdout || '')).text || '' } catch { sample = '' }
    const payload = { name, metrics: profile.metrics, sampleText: sample }
    system = '你是写作风格蒸馏专家。请依据量化风格指标与样文片段，总结可复用的写作风格指引。只输出一个合法 JSON 对象，不要 markdown 代码块或任何额外文字。默认使用简体中文（样文为其他语言时跟随样文）。保留事实、术语、引用与论证方向的约束，不得建议伪造、隐瞒或规避任何 AI 检测；不要编造未观察到的特征。输出字段：tone(string)、sentencePatterns(string[])、paragraphStructure(string[])、diction(string[])、rhetoricalMoves(string[])、writingChecklist(string[])、caveats(string[])。'
    userText = '样文名称：' + name + '\n以下是量化风格指标与样文片段（JSON）：\n' + compactProfile(payload, 16000)
  }
  const response = await callDistillModel(ctx, system, userText)
  const guide = parseModelJson(response.text)
  return { engine: 'dsh-llm', provider: response.provider, model: response.model, createdAt: new Date().toISOString(), guide }
}

async function handleState(ctx, req, res) {
  if (methodNotAllowed(req, res, 'GET')) return
  const config = await readConfig()
  const formats = await listProfiles('format')
  const styles = await listProfiles('style')
  sendJson(res, 200, { ok: true, config, formats, styles, llm: llmInfo(ctx) })
}

async function handleConfig(req, res) {
  if (methodNotAllowed(req, res, 'POST')) return
  assertSameOrigin(req)
  const body = await readJsonBody(req, MAX_CONFIG_BODY)
  const saved = await enqueue(async () => {
    const next = { ...(await readConfig()) }
    if (Object.prototype.hasOwnProperty.call(body, 'intentGuard')) {
      if (typeof body.intentGuard !== 'boolean') throw new HttpError(400, 'intentGuard 必须是布尔值')
      next.intentGuard = body.intentGuard
    }
    if (Object.prototype.hasOwnProperty.call(body, 'reviewLoop')) {
      if (typeof body.reviewLoop !== 'boolean') throw new HttpError(400, 'reviewLoop 必须是布尔值')
      next.reviewLoop = body.reviewLoop
    }
    if (Object.prototype.hasOwnProperty.call(body, 'customInstructions')) {
      if (typeof body.customInstructions !== 'string') throw new HttpError(400, 'customInstructions 必须是字符串')
      if (body.customInstructions.length > 8000) throw new HttpError(400, '自定义指引最多 8000 个字符')
      next.customInstructions = body.customInstructions
    }
    for (const [field, kind] of [['defaultFormatProfileId', 'format'], ['defaultStyleProfileId', 'style']]) {
      if (!Object.prototype.hasOwnProperty.call(body, field)) continue
      const value = body[field]
      if (typeof value !== 'string') throw new HttpError(400, field + ' 必须是字符串')
      if (value) {
        if (!PROFILE_ID.test(value)) throw new HttpError(400, '模板标识无效')
        const found = (await readCatalog(kind)).entries.find((entry) => entry.id === value)
        if (!found) throw new HttpError(400, '所选默认模板不存在')
      }
      next[field] = value
    }
    await writeJsonAtomic(configPath(), next)
    return next
  })
  sendJson(res, 200, { ok: true, config: saved })
}

async function handleLearn(kind, ctx, req, res) {
  if (methodNotAllowed(req, res, 'POST')) return
  assertSameOrigin(req)
  const body = await readJsonBody(req, MAX_UPLOAD_BODY)
  const originalName = String(body.fileName || '').split(/[\\/]/).pop() || ''
  const ext = originalName.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] || ''
  if (!originalName || !ALLOWED_EXTENSIONS[kind].includes(ext)) {
    throw new HttpError(400, kind === 'format' ? '论文格式模板只支持 .docx 或 .pdf 文件' : '写作风格样文支持 .txt、.md、.docx 或 .pdf 文件')
  }
  let bytes
  try { bytes = Buffer.from(String(body.dataBase64 || ''), 'base64') } catch { bytes = Buffer.alloc(0) }
  if (!bytes.length) throw new HttpError(400, '上传文件为空')
  if (bytes.length > MAX_UPLOAD_BYTES) throw new HttpError(413, '上传文件超过 20 MB 限制')
  if (ext === '.docx' && !(bytes[0] === 0x50 && bytes[1] === 0x4b)) throw new HttpError(400, '文件不是有效的 DOCX（ZIP）文档')
  if (ext === '.pdf' && bytes.subarray(0, 1024).toString('latin1').indexOf('%PDF-') < 0) throw new HttpError(400, '文件不是有效的 PDF 文档')
  const fallbackName = originalName.slice(0, -ext.length) || (kind === 'format' ? '论文格式模板' : '写作风格模板')
  const name = body.name === undefined || String(body.name).trim() === '' ? fallbackName.slice(0, 80) : cleanText(body.name, '模板名称', 80)
  if (Object.prototype.hasOwnProperty.call(body, 'useModel') && typeof body.useModel !== 'boolean') throw new HttpError(400, 'useModel 必须是布尔值')
  const useModel = body.useModel === true
  if (useModel && !llmRoute(ctx)) throw new HttpError(503, '当前部署没有可用的默认模型或 LLM 服务，无法使用模型蒸馏；请在 DSH 模型设置中配置默认模型，或关闭“使用模型增强蒸馏”')

  const entry = await enqueue(async () => {
    const id = newProfileId(kind)
    const sourceDir = sourcesDir(kind)
    const outDir = profilesDir(kind)
    await mkdir(sourceDir, { recursive: true })
    await mkdir(outDir, { recursive: true })
    const sourceFile = id + ext
    const source = join(sourceDir, sourceFile)
    const output = profilePath(kind, id)
    await writeFile(source, bytes)
    try {
      await runPython([join(PLUGIN_ROOT, PROFILE_SCRIPTS[kind][ext]), 'learn', source, '--name', name, '--output', output])
      const profile = JSON.parse(await readFile(output, 'utf8'))
      if (useModel) {
        const distillation = await buildModelDistillation(ctx, kind, name, profile, source)
        profile.modelDistillation = distillation
        await writeFile(output, JSON.stringify(profile, null, 2) + '\n', 'utf8')
      }
      const now = new Date().toISOString()
      const created = {
        id,
        name,
        createdAt: now,
        updatedAt: now,
        sourceName: originalName.slice(0, 180),
        sourceFile,
        modelEnhanced: useModel,
        ...(useModel && profile.modelDistillation ? { model: profile.modelDistillation.provider + '/' + profile.modelDistillation.model } : {}),
        summary: summarizeProfile(kind, profile),
      }
      const catalog = await readCatalog(kind)
      await writeJsonAtomic(catalogPath(kind), { version: 1, entries: [...catalog.entries, created] })
      return created
    } catch (error) {
      await rm(source, { force: true }).catch(() => {})
      await rm(output, { force: true }).catch(() => {})
      throw error
    }
  })
  sendJson(res, 200, { ok: true, entry })
}

async function handleDelete(req, res) {
  if (methodNotAllowed(req, res, 'POST')) return
  assertSameOrigin(req)
  const body = await readJsonBody(req, 8 * 1024)
  const kind = body.kind
  const id = body.id
  if (kind !== 'format' && kind !== 'style') throw new HttpError(400, 'kind 必须是 format 或 style')
  if (typeof id !== 'string' || !PROFILE_ID.test(id)) throw new HttpError(400, '模板标识无效')
  await enqueue(async () => {
    const catalog = await readCatalog(kind)
    const entry = catalog.entries.find((item) => item.id === id)
    if (!entry) throw new HttpError(404, '模板不存在或已被删除')
    await rm(profilePath(kind, id), { force: true })
    if (entry.sourceFile && entry.sourceFile.split(/[\\/]/).pop() === entry.sourceFile) {
      await rm(join(sourcesDir(kind), entry.sourceFile), { force: true })
    }
    const entries = catalog.entries.filter((item) => item.id !== id)
    await writeJsonAtomic(catalogPath(kind), { version: 1, entries })
    const config = await readConfig()
    const field = kind === 'format' ? 'defaultFormatProfileId' : 'defaultStyleProfileId'
    if (config[field] === id) {
      config[field] = ''
      await writeJsonAtomic(configPath(), config)
    }
  })
  sendJson(res, 200, { ok: true })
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
      add('/learn/format', (req, res) => handleLearn('format', ctx, req, res))
      add('/learn/style', (req, res) => handleLearn('style', ctx, req, res))
      add('/delete', handleDelete)
      return () => {
        for (const dispose of disposers.reverse()) {
          try { dispose() } catch {}
        }
      }
    }, 'dsh-engine-mode console routes')
  })
}
