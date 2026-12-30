import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const CONFIG_DEFAULTS = Object.freeze({
  version: 1,
  intentGuard: true,
  reviewLevel: 0,
  reviewLoop: false,
  reviewStrictness: 2,
  customInstructions: '',
  templateFolder: '',
  autoUpdate: false,
  logTier: 3,
  logEnabled: true,
  logLevel: 'info',
  logConsole: false,
})

// Document templates the engine-mode agent may pick from the operator's folder.
const TEMPLATE_EXTENSIONS = new Set(['.docx', '.dotx', '.doc', '.dotm', '.pdf'])
const MAX_TEMPLATE_SCAN = 500
const MAX_TEMPLATE_FOLDER = 2000
const LOG_LEVELS = new Set(['debug', 'info', 'warn', 'error'])

export function clampCfgInt(value, min, max, fallback) {
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}
// Review level (0 off / 1 宽松 / 2 适度 / 3 严格) -> gate strictness (review_gate 1-4).
export function strictnessFromReviewLevel(level) { return ({ 1: 1, 2: 3, 3: 4 })[level] || 0 }
export function reviewLevelFromStrictness(value) { const n = Number(value) || 0; if (n >= 4) return 3; if (n >= 2) return 2; if (n >= 1) return 1; return 0 }
// Log tier (0 off / 1 error / 2 warn / 3 info / 4 debug) <-> logger level string.
export function levelFromTier(tier) { return ({ 1: 'error', 2: 'warn', 3: 'info', 4: 'debug' })[tier] || 'info' }
export function tierFromLevel(level) { return ({ error: 1, warn: 2, info: 3, debug: 4 })[String(level).toLowerCase()] || 3 }

export function dataRoot() {
  const configured = process.env.DSH_HOME?.trim()
  return join(configured ? resolve(configured) : join(homedir(), '.dsh'), 'engine-mode')
}

export function configPath() { return join(dataRoot(), 'config.json') }

export function logFilePath() { return join(dataRoot(), 'logs', 'engine-mode.log') }

export function environmentPath() { return join(dataRoot(), 'environment.json') }

export function normalizeConfig(raw, fallback = CONFIG_DEFAULTS) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const base = fallback && typeof fallback === 'object' ? fallback : CONFIG_DEFAULTS
  const has = (key) => Object.prototype.hasOwnProperty.call(source, key)
  const folderFrom = (value) => (typeof value === 'string' ? value.trim().slice(0, MAX_TEMPLATE_FOLDER) : '')
  const pickBool = (key, dflt) => (typeof source[key] === 'boolean' ? source[key] : (typeof base[key] === 'boolean' ? base[key] : dflt))

  // Review: reviewLevel (0 off / 1 宽松 / 2 适度 / 3 严格) drives reviewLoop + reviewStrictness.
  const explicitReviewLevel = has('reviewLevel')
  const legacyStrictness = clampCfgInt(has('reviewStrictness') ? source.reviewStrictness : base.reviewStrictness, 1, 4, 2)
  const legacyReviewLoop = pickBool('reviewLoop', false)
  const reviewLevel = explicitReviewLevel
    ? clampCfgInt(source.reviewLevel, 0, 3, 0)
    : (legacyReviewLoop ? reviewLevelFromStrictness(legacyStrictness) : 0)
  const reviewLoop = explicitReviewLevel ? reviewLevel > 0 : legacyReviewLoop
  const reviewStrictness = explicitReviewLevel ? (strictnessFromReviewLevel(reviewLevel) || 2) : legacyStrictness

  // Logging: logTier (0 off / 1 error / 2 warn / 3 info / 4 debug) drives logEnabled + logLevel.
  const explicitLogTier = has('logTier')
  const legacyLogEnabled = pickBool('logEnabled', true)
  const legacyLogLevel = (() => { const v = String((has('logLevel') ? source.logLevel : base.logLevel) ?? '').toLowerCase(); return LOG_LEVELS.has(v) ? v : 'info' })()
  const logTier = explicitLogTier ? clampCfgInt(source.logTier, 0, 4, 3) : (legacyLogEnabled ? tierFromLevel(legacyLogLevel) : 0)
  const logEnabled = explicitLogTier ? logTier > 0 : legacyLogEnabled
  const logLevel = explicitLogTier ? levelFromTier(logTier) : legacyLogLevel

  return {
    version: 1,
    intentGuard: pickBool('intentGuard', true),
    reviewLevel,
    reviewLoop,
    reviewStrictness,
    customInstructions: typeof source.customInstructions === 'string'
      ? source.customInstructions.slice(0, 8000)
      : (typeof base.customInstructions === 'string' ? base.customInstructions : ''),
    templateFolder: has('templateFolder') ? folderFrom(source.templateFolder) : folderFrom(base.templateFolder),
    autoUpdate: pickBool('autoUpdate', false),
    logTier,
    logEnabled,
    logLevel,
    logConsole: pickBool('logConsole', false),
  }
}

export function readConfigSync() {
  try {
    const file = configPath()
    if (!existsSync(file)) return normalizeConfig(null)
    return normalizeConfig(JSON.parse(readFileSync(file, 'utf8')))
  } catch {
    return normalizeConfig(null)
  }
}

export async function readConfig() {
  try {
    return normalizeConfig(JSON.parse(await readFile(configPath(), 'utf8')))
  } catch {
    return normalizeConfig(null)
  }
}

export function writeJsonSync(file, value) {
  mkdirSync(dirname(file), { recursive: true })
  const temporary = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n', 'utf8')
  renameSync(temporary, file)
}

export async function writeJsonAtomic(file, value) {
  await mkdir(dirname(file), { recursive: true })
  const temporary = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  await writeFile(temporary, JSON.stringify(value, null, 2) + '\n', 'utf8')
  await rename(temporary, file)
}

/** List document template files under the configured folder. Never modifies the folder. */
export function scanTemplateFolder(folder) {
  const value = typeof folder === 'string' ? folder.trim() : ''
  if (!value) return []
  let dirents
  try {
    if (!statSync(value).isDirectory()) return []
    dirents = readdirSync(value, { withFileTypes: true })
  } catch {
    return []
  }
  const files = []
  for (const dirent of dirents) {
    if (!dirent.isFile()) continue
    const ext = (dirent.name.match(/\.[^.]+$/) || [''])[0].toLowerCase()
    if (!TEMPLATE_EXTENSIONS.has(ext)) continue
    const full = join(value, dirent.name)
    let info
    try { info = statSync(full) } catch { continue }
    files.push({ name: dirent.name, path: full, ext, size: info.size, modifiedAt: info.mtime.toISOString() })
    if (files.length >= MAX_TEMPLATE_SCAN) break
  }
  files.sort((a, b) => a.name.localeCompare(b.name))
  return files
}

/** Snapshot used by the engine-mode Host plugin when it mounts a preset generation. */
export function loadPromptCustomizationSync() {
  const config = readConfigSync()
  return { config, templates: scanTemplateFolder(config.templateFolder) }
}
