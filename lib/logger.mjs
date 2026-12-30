import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

export const LOG_LEVELS = ['debug', 'info', 'warn', 'error']
const RANK = { debug: 10, info: 20, warn: 30, error: 40 }

export function normalizeLevel(level, fallback = 'info') {
  const value = String(level ?? '').toLowerCase()
  return LOG_LEVELS.includes(value) ? value : fallback
}

function defaultDataRoot() {
  try {
    const configured = process.env.DSH_HOME?.trim()
    return join(configured ? resolve(configured) : join(homedir(), '.dsh'), 'engine-mode')
  } catch {
    return join(homedir(), '.dsh', 'engine-mode')
  }
}

function stringify(data) {
  if (data === undefined) return ''
  try {
    const text = typeof data === 'string' ? data : JSON.stringify(data)
    if (text === undefined) return ''
    return text.length > 4000 ? text.slice(0, 4000) + '…' : text
  } catch {
    return String(data)
  }
}

/**
 * Create a resilient file logger for plugin debugging.
 * - Writes one line per record to <dataRoot>/logs/engine-mode.log
 * - Rotates by size (default 2MB) keeping `keep` older files
 * - Optional mirror to stderr (console)
 * - Never throws: logging failures are swallowed so they cannot break the plugin
 */
export function createLogger(options = {}) {
  const dataRoot = options.dataRoot || defaultDataRoot()
  const dir = options.dir || join(dataRoot, 'logs')
  const file = options.file || join(dir, 'engine-mode.log')
  const maxBytes = Number.isFinite(options.maxBytes) && options.maxBytes > 0 ? options.maxBytes : 2 * 1024 * 1024
  const keep = Number.isInteger(options.keep) && options.keep > 0 ? options.keep : 3

  let enabled = options.enabled !== false
  let level = normalizeLevel(options.level, 'info')
  let consoleOn = options.console === true
  let threshold = RANK[level]

  function rotate() {
    try {
      if (!existsSync(file) || statSync(file).size < maxBytes) return
      for (let i = keep - 1; i >= 1; i--) {
        const from = file + '.' + i
        const to = file + '.' + (i + 1)
        if (existsSync(from)) {
          try { renameSync(from, to) } catch { /* ignore */ }
        }
      }
      try { renameSync(file, file + '.1') } catch { /* ignore */ }
    } catch { /* ignore */ }
  }

  function emit(lvl, scope, message, data) {
    if (!enabled) return
    if ((RANK[lvl] || RANK.info) < threshold) return
    const line = new Date().toISOString()
      + ' [' + lvl.toUpperCase() + ']'
      + (scope ? ' [' + scope + ']' : '')
      + ' ' + String(message == null ? '' : message)
      + (data === undefined ? '' : ' ' + stringify(data))
    try {
      mkdirSync(dir, { recursive: true })
      rotate()
      appendFileSync(file, line + '\n', 'utf8')
    } catch { /* logging must never throw */ }
    if (consoleOn) {
      try { process.stderr.write(line + '\n') } catch { /* ignore */ }
    }
  }

  return {
    dir,
    file,
    get enabled() { return enabled },
    get level() { return level },
    get console() { return consoleOn },
    setEnabled(value) { enabled = value !== false; return enabled },
    setLevel(value) { level = normalizeLevel(value, level); threshold = RANK[level]; return level },
    setConsole(value) { consoleOn = value === true; return consoleOn },
    debug(scope, message, data) { emit('debug', scope, message, data) },
    info(scope, message, data) { emit('info', scope, message, data) },
    warn(scope, message, data) { emit('warn', scope, message, data) },
    error(scope, message, data) { emit('error', scope, message, data) },
  }
}

let current = createLogger({ enabled: false })

export function setLogger(logger) {
  if (logger && typeof logger.info === 'function') current = logger
  return current
}

export function getLogger() {
  return current
}

/** Redact obvious secrets and cap length before writing tool args to the log. */
function summarizeArgs(args) {
  try {
    const text = JSON.stringify(args)
    if (!text) return ''
    const capped = text.length > 800 ? text.slice(0, 800) + '…' : text
    return capped.replace(/("?(?:token|password|passwd|secret|apikey|apiKey|authorization)"?\s*:\s*)"[^"]*"/gi, '$1"***"')
  } catch {
    return '[unserializable]'
  }
}

/**
 * Wrap a tool execute so every plugin usage is recorded: tool name, calling agent,
 * duration, decrypted-free arg summary, and outcome (ok / not-ok / threw).
 * Logging never throws, so it cannot break the tool itself.
 */
export function withUsageLog(name, execute) {
  return async function loggedTool(args, exec) {
    const log = getLogger()
    const startedAt = Date.now()
    const agent = exec && exec.agent ? (exec.agent.id || exec.agent.name) : undefined
    const summary = summarizeArgs(args)
    try {
      const result = await execute(args, exec)
      const record = { agent, ms: Date.now() - startedAt, args: summary }
      if (result && typeof result === 'object' && (result.ok === false || result.error)) {
        log.warn('tool', name + (result.error ? ' (not-ok)' : ' (ok=false)'), record)
      } else {
        log.info('tool', name, record)
      }
      return result
    } catch (error) {
      log.error('tool', name + ' (threw)', { agent, ms: Date.now() - startedAt, args: summary, error: String(error && error.message ? error.message : error) })
      throw error
    }
  }
}
