import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const CONFIG_DEFAULTS = Object.freeze({
  version: 1,
  intentGuard: true,
  reviewLoop: false,
  customInstructions: '',
  defaultFormatProfileId: '',
  defaultStyleProfileId: '',
})

export const PROFILE_KINDS = Object.freeze({
  format: { dir: 'formats', label: '论文格式模板', prefix: 'fmt' },
  style: { dir: 'styles', label: '写作风格模板', prefix: 'sty' },
})

const PROFILE_ID = /^[a-z0-9][a-z0-9-]{2,80}$/

export function dataRoot() {
  const configured = process.env.DSH_HOME?.trim()
  return join(configured ? resolve(configured) : join(homedir(), '.dsh'), 'engine-mode')
}

function kindInfo(kind) {
  const info = PROFILE_KINDS[kind]
  if (!info) throw new Error(`未知模板类型: ${kind}`)
  return info
}

export function kindDir(kind) { return join(dataRoot(), kindInfo(kind).dir) }
export function profilesDir(kind) { return join(kindDir(kind), 'profiles') }
export function sourcesDir(kind) { return join(kindDir(kind), 'sources') }
export function catalogPath(kind) { return join(kindDir(kind), 'catalog.json') }
export function configPath() { return join(dataRoot(), 'config.json') }
export function profilePath(kind, id) {
  if (!PROFILE_ID.test(String(id ?? ''))) throw new Error('Invalid profile id')
  return join(profilesDir(kind), `${id}.json`)
}
export function newProfileId(kind) {
  return `${kindInfo(kind).prefix}-${Date.now().toString(36)}-${randomBytes(2).toString('hex')}`
}

export function normalizeConfig(raw, fallback = CONFIG_DEFAULTS) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const base = fallback && typeof fallback === 'object' ? fallback : CONFIG_DEFAULTS
  return {
    version: 1,
    intentGuard: typeof source.intentGuard === 'boolean' ? source.intentGuard : (typeof base.intentGuard === 'boolean' ? base.intentGuard : true),
    reviewLoop: typeof source.reviewLoop === 'boolean' ? source.reviewLoop : (typeof base.reviewLoop === 'boolean' ? base.reviewLoop : false),
    customInstructions: typeof source.customInstructions === 'string'
      ? source.customInstructions.slice(0, 8000)
      : (typeof base.customInstructions === 'string' ? base.customInstructions : ''),
    defaultFormatProfileId: typeof source.defaultFormatProfileId === 'string' && PROFILE_ID.test(source.defaultFormatProfileId)
      ? source.defaultFormatProfileId
      : (typeof base.defaultFormatProfileId === 'string' && PROFILE_ID.test(base.defaultFormatProfileId) ? base.defaultFormatProfileId : ''),
    defaultStyleProfileId: typeof source.defaultStyleProfileId === 'string' && PROFILE_ID.test(source.defaultStyleProfileId)
      ? source.defaultStyleProfileId
      : (typeof base.defaultStyleProfileId === 'string' && PROFILE_ID.test(base.defaultStyleProfileId) ? base.defaultStyleProfileId : ''),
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

function normalizeEntry(kind, entry) {
  if (!entry || typeof entry !== 'object' || !PROFILE_ID.test(String(entry.id ?? ''))) return null
  try { if (!existsSync(profilePath(kind, entry.id))) return null } catch { return null }
  return {
    id: entry.id,
    name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim().slice(0, 80) : entry.id,
    createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : '',
    updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : (typeof entry.createdAt === 'string' ? entry.createdAt : ''),
    sourceName: typeof entry.sourceName === 'string' ? entry.sourceName.slice(0, 180) : '',
    sourceFile: typeof entry.sourceFile === 'string' ? entry.sourceFile : '',
    modelEnhanced: entry.modelEnhanced === true,
    ...(typeof entry.model === 'string' && entry.model.trim() ? { model: entry.model.trim().slice(0, 160) } : {}),
    summary: entry.summary && typeof entry.summary === 'object' && !Array.isArray(entry.summary) ? entry.summary : {},
  }
}

export function readCatalogSync(kind) {
  kindInfo(kind)
  try {
    const file = catalogPath(kind)
    if (!existsSync(file)) return { version: 1, entries: [] }
    const raw = JSON.parse(readFileSync(file, 'utf8'))
    const entries = (Array.isArray(raw?.entries) ? raw.entries : []).map((entry) => normalizeEntry(kind, entry)).filter(Boolean)
    return { version: 1, entries }
  } catch {
    return { version: 1, entries: [] }
  }
}

export async function readCatalog(kind) {
  kindInfo(kind)
  try {
    const raw = JSON.parse(await readFile(catalogPath(kind), 'utf8'))
    const entries = (Array.isArray(raw?.entries) ? raw.entries : []).map((entry) => normalizeEntry(kind, entry)).filter(Boolean)
    return { version: 1, entries }
  } catch {
    return { version: 1, entries: [] }
  }
}

export async function listProfiles(kind) {
  return (await readCatalog(kind)).entries
}

export function listProfilesSync(kind) {
  return readCatalogSync(kind).entries
}

/** Snapshot used by the engine-mode Host plugin when it mounts a preset generation. */
export function loadPromptCustomizationSync() {
  const config = readConfigSync()
  const pick = (kind, id) => {
    if (!id) return null
    const entry = readCatalogSync(kind).entries.find((item) => item.id === id)
    return entry ? { ...entry, path: profilePath(kind, id) } : null
  }
  return {
    config,
    format: pick('format', config.defaultFormatProfileId),
    style: pick('style', config.defaultStyleProfileId),
  }
}
