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
  reviewLoop: false,
  reviewStrictness: 2,
  customInstructions: '',
  templateFolder: '',
  autoUpdate: false,
  logEnabled: true,
  logLevel: 'info',
  logConsole: false,
})

// Document templates the engine-mode agent may pick from the operator's folder.
const TEMPLATE_EXTENSIONS = new Set(['.docx', '.dotx', '.doc', '.dotm', '.pdf'])
const MAX_TEMPLATE_SCAN = 500
const MAX_TEMPLATE_FOLDER = 2000
const LOG_LEVELS = new Set(['debug', 'info', 'warn', 'error'])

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
  const folderFrom = (value) => (typeof value === 'string' ? value.trim().slice(0, MAX_TEMPLATE_FOLDER) : '')
  return {
    version: 1,
    intentGuard: typeof source.intentGuard === 'boolean' ? source.intentGuard : (typeof base.intentGuard === 'boolean' ? base.intentGuard : true),
    reviewLoop: typeof source.reviewLoop === 'boolean' ? source.reviewLoop : (typeof base.reviewLoop === 'boolean' ? base.reviewLoop : false),
    reviewStrictness: (() => {
      const raw = Object.prototype.hasOwnProperty.call(source, 'reviewStrictness') ? source.reviewStrictness : base.reviewStrictness
      const n = Number.parseInt(raw, 10)
      return Number.isFinite(n) ? Math.min(4, Math.max(1, n)) : 2
    })(),
    customInstructions: typeof source.customInstructions === 'string'
      ? source.customInstructions.slice(0, 8000)
      : (typeof base.customInstructions === 'string' ? base.customInstructions : ''),
    templateFolder: Object.prototype.hasOwnProperty.call(source, 'templateFolder')
      ? folderFrom(source.templateFolder)
      : folderFrom(base.templateFolder),
    autoUpdate: typeof source.autoUpdate === 'boolean'
      ? source.autoUpdate
      : (typeof base.autoUpdate === 'boolean' ? base.autoUpdate : false),
    logEnabled: typeof source.logEnabled === 'boolean'
      ? source.logEnabled
      : (typeof base.logEnabled === 'boolean' ? base.logEnabled : true),
    logLevel: (() => {
      const raw = Object.prototype.hasOwnProperty.call(source, 'logLevel') ? source.logLevel : base.logLevel
      const value = String(raw ?? '').toLowerCase()
      return LOG_LEVELS.has(value) ? value : 'info'
    })(),
    logConsole: typeof source.logConsole === 'boolean'
      ? source.logConsole
      : (typeof base.logConsole === 'boolean' ? base.logConsole : false),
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
