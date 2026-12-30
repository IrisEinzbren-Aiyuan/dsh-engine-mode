// GitHub auto-update: version comparison, latest-release check, download AND
// install (overwrite the installed plugin directory), plus cleanup of staged
// installers and old packages. The upstream repo is public, so checks/downloads
// use the unauthenticated API and no credential is stored.
import { readdir, stat, mkdir, writeFile, copyFile, rm } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { dataRoot } from './customization.mjs'

const execFileAsync = promisify(execFile)

export const UPSTREAM_REPO = 'IrisEinzbren-Aiyuan/dsh-engine-mode'
export const DEFAULT_TIMEOUT_MS = 12000
const API_LATEST = `https://api.github.com/repos/${UPSTREAM_REPO}/releases/latest`
// Only these hosts may serve a downloaded release package (guards SSRF if the
// release metadata were ever tampered with).
const ALLOWED_HOSTS = ['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com', 'codeload.github.com', 'githubusercontent.com']

const PACKAGE_JSON = fileURLToPath(new URL('../package.json', import.meta.url))

/** The installed plugin directory (package root) that an update overwrites. */
export function pluginRoot() {
  return dirname(PACKAGE_JSON)
}

/** The folder where downloaded update packages are staged for a later restart. */
export function updatesRoot() {
  return join(dataRoot(), 'updates')
}

/**
 * The folder where the previously installed plugin directory is archived before
 * an update overwrites it. A DSH session is bound to the agent-preset generation
 * that created it; replacing the plugin in place retires that generation and can
 * make older sessions unopenable. Keeping a copy lets the operator roll back to
 * the exact version that owns the session, so conversations are never lost.
 */
export function pluginBackupsRoot() {
  return join(dataRoot(), 'plugin-backups')
}

const MAX_PLUGIN_BACKUPS = 10

/** Read the `version` from a plugin directory's package.json, or null. */
function readVersionAt(dir) {
  try {
    return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version || null
  } catch {
    return null
  }
}

function backupStamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}-${String(date.getMilliseconds()).padStart(3, '0')}`
}

/** The installed plugin version, read from this package's package.json. */
export function readCurrentVersion() {
  try {
    return JSON.parse(readFileSync(PACKAGE_JSON, 'utf8')).version || '0.0.0'
  } catch {
    return '0.0.0'
  }
}

/** Parse "v2.7.0" / "2.7.0-beta" into [2,7,0]; null when unparseable. */
export function parseVersion(text) {
  const match = String(text || '').trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)/)
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null
}

/** -1 when a<b, 0 when equal (or unparseable), 1 when a>b. */
export function compareVersions(a, b) {
  const pa = parseVersion(a)
  const pb = parseVersion(b)
  if (!pa || !pb) return 0
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1
  }
  return 0
}

/**
 * Classify the version jump per the VerX.Y.Z rule:
 * X+1 → "major"（大更新）, Y+1 → "minor"（中更新）, Z+1 → "patch"（小更新）.
 * Returns null when it is not an upgrade.
 */
export function classifyVersionChange(current, latest) {
  const a = parseVersion(current)
  const b = parseVersion(latest)
  if (!a || !b) return null
  if (b[0] > a[0]) return 'major'
  if (b[1] > a[1]) return 'minor'
  if (b[2] > a[2]) return 'patch'
  return null
}

/** Prefer a source tarball, then any tgz/zip, else the first downloadable asset. */
export function pickUpdateAsset(assets) {
  if (!Array.isArray(assets)) return null
  const usable = assets.filter((a) => a && typeof a.url === 'string' && a.url)
  const prefer = ['-source.tar.gz', '.tar.gz', '.tgz', '.zip']
  for (const suffix of prefer) {
    const hit = usable.find((a) => typeof a.name === 'string' && a.name.endsWith(suffix))
    if (hit) return hit
  }
  return usable[0] || null
}

function isAllowedUrl(rawUrl) {
  try {
    const url = new URL(rawUrl)
    if (url.protocol !== 'https:') return false
    return ALLOWED_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith('.' + host))
  } catch {
    return false
  }
}

async function requestJson(url, { fetchImpl, token, timeoutMs } = {}) {
  const doFetch = fetchImpl || fetch
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs || DEFAULT_TIMEOUT_MS)
  try {
    const headers = { 'user-agent': 'dsh-engine-mode-updater', accept: 'application/vnd.github+json' }
    if (token) headers.authorization = 'Bearer ' + token
    const response = await doFetch(url, { headers, signal: controller.signal })
    if (!response.ok) throw new Error('GitHub API HTTP ' + response.status)
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

/** Normalize the latest release JSON into a compact object. */
export async function fetchLatestRelease(options = {}) {
  const data = await requestJson(API_LATEST, options)
  const assets = Array.isArray(data.assets)
    ? data.assets.map((a) => ({ name: String(a.name || ''), url: String(a.browser_download_url || ''), size: Number(a.size) || 0, contentType: a.content_type || '' }))
    : []
  const tag = String(data.tag_name || '')
  return {
    version: parseVersion(tag) ? tag.replace(/^v/i, '') : tag,
    tag,
    name: String(data.name || tag),
    notes: typeof data.body === 'string' ? data.body.slice(0, 8000) : '',
    htmlUrl: String(data.html_url || ''),
    publishedAt: data.published_at || null,
    assets,
  }
}

/** Compare the installed version with the latest release. */
export async function checkForUpdate(options = {}) {
  const current = options.current || readCurrentVersion()
  const release = await fetchLatestRelease(options)
  const updateAvailable = compareVersions(release.version, current) > 0
  return {
    current,
    latest: release.version,
    tag: release.tag,
    name: release.name,
    notes: release.notes,
    htmlUrl: release.htmlUrl,
    publishedAt: release.publishedAt,
    updateAvailable,
    changeType: updateAvailable ? classifyVersionChange(current, release.version) : null,
    asset: pickUpdateAsset(release.assets),
  }
}

/** Describe an already-staged update file for a version, or null. */
export async function describeStaged(version) {
  if (!version) return null
  const dir = join(updatesRoot(), String(version))
  let names
  try {
    names = await readdir(dir)
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
  for (const name of names) {
    const full = join(dir, name)
    try {
      const info = await stat(full)
      if (info.isFile() && info.size > 0) return { version: String(version), name, path: full, bytes: info.size }
    } catch { /* skip */ }
  }
  return null
}

/**
 * Download one release asset into `<DSH_HOME>/engine-mode/updates/<version>/`.
 * Returns { path, name, bytes }. Rejects non-HTTPS or non-allowlisted hosts.
 */
export async function downloadUpdateAsset(asset, options = {}) {
  if (!asset || typeof asset.url !== 'string' || !asset.url) throw new Error('missing asset url')
  if (!isAllowedUrl(asset.url)) throw new Error('refused to download from an untrusted host')
  const doFetch = options.fetchImpl || fetch
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || 60000)
  try {
    const headers = { 'user-agent': 'dsh-engine-mode-updater' }
    if (options.token) headers.authorization = 'Bearer ' + options.token
    const response = await doFetch(asset.url, { headers, signal: controller.signal })
    if (!response.ok) throw new Error('download HTTP ' + response.status)
    const buffer = Buffer.from(await response.arrayBuffer())
    const dir = join(updatesRoot(), String(options.version || 'latest'))
    await mkdir(dir, { recursive: true })
    const name = String(asset.name || 'update-package')
    const file = join(dir, name)
    await writeFile(file, buffer)
    return { version: String(options.version || 'latest'), name, path: file, bytes: buffer.length }
  } finally {
    clearTimeout(timer)
  }
}

/** Delete every staged installer body and old package under updates/. */
export async function cleanupStaged() {
  const dir = updatesRoot()
  let names
  try {
    names = await readdir(dir)
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
  const removed = []
  for (const name of names) {
    try {
      await rm(join(dir, name), { recursive: true, force: true })
      removed.push(name)
    } catch { /* skip busy entries */ }
  }
  return removed
}

async function extractTar(archive, dest) {
  await execFileAsync('tar', ['-xzf', archive, '-C', dest], { windowsHide: true, timeout: 120000, maxBuffer: 16 * 1024 * 1024 })
}

async function copyTree(src, dst) {
  let count = 0
  const skip = new Set(['.git', 'node_modules', '.opencode', '.dsh-engine-mode'])
  async function walk(s, d) {
    const entries = await readdir(s, { withFileTypes: true })
    for (const entry of entries) {
      if (skip.has(entry.name)) continue
      const sp = join(s, entry.name)
      const dp = join(d, entry.name)
      if (entry.isDirectory()) { await mkdir(dp, { recursive: true }); await walk(sp, dp) }
      else if (entry.isFile()) { await mkdir(d, { recursive: true }); await copyFile(sp, dp); count += 1 }
    }
  }
  await walk(src, dst)
  return count
}

/** Best-effort retention: keep only the newest MAX_PLUGIN_BACKUPS archives. */
async function prunePluginBackups() {
  let names
  try { names = await readdir(pluginBackupsRoot()) } catch { return }
  const entries = []
  for (const name of names) {
    try { entries.push({ name, mtime: (await stat(join(pluginBackupsRoot(), name))).mtimeMs }) } catch { /* skip */ }
  }
  entries.sort((a, b) => b.mtime - a.mtime)
  for (const stale of entries.slice(MAX_PLUGIN_BACKUPS)) {
    try { await rm(join(pluginBackupsRoot(), stale.name), { recursive: true, force: true }) } catch { /* skip busy */ }
  }
}

/**
 * Archive the currently installed plugin directory into
 * `<DSH_HOME>/engine-mode/plugin-backups/<version>-<stamp>/` before an update
 * overwrites it. Returns { path, version, files } or null when there is nothing
 * to back up. The archive survives `cleanupStaged`, so an operator can always
 * restore the exact version that owns an older session.
 */
export async function backupInstalled(target, fromVersion, options = {}) {
  const src = target || pluginRoot()
  let info
  try { info = await stat(src) } catch { return null }
  if (!info.isDirectory()) return null
  const version = String(options.version || fromVersion || readVersionAt(src) || 'unknown')
  const stamp = options.timestamp ? String(options.timestamp) : backupStamp(options.now instanceof Date ? options.now : new Date())
  const dest = join(pluginBackupsRoot(), `${version.replace(/[^\w.-]+/g, '_')}-${stamp}`)
  let files = 0
  try {
    files = await copyTree(src, dest)
  } catch {
    try { await rm(dest, { recursive: true, force: true }) } catch { /* ignore */ }
    return null
  }
  if (files === 0) {
    try { await rm(dest, { recursive: true, force: true }) } catch { /* ignore */ }
    return null
  }
  await prunePluginBackups()
  return { path: dest, version, files }
}

/**
 * Download the release asset, extract it, and overwrite the installed plugin
 * directory so the update is actually applied. Before overwriting, the version
 * currently installed is archived under plugin-backups/ (see backupInstalled) so
 * the operator can roll back to the preset generation that owns older sessions.
 * Afterwards every staged installer body and old package under updates/ is
 * deleted (the plugin-backups archive is kept).
 * Returns { installed, version, files, target, backup, removed }.
 */
export async function installUpdate(asset, options = {}) {
  const version = String(options.version || 'latest')
  const target = options.pluginRoot || pluginRoot()
  const downloaded = await downloadUpdateAsset(asset, { version, fetchImpl: options.fetchImpl, timeoutMs: options.timeoutMs })
  const extractDir = join(updatesRoot(), '.extract-' + process.pid + '-' + Date.now())
  await mkdir(extractDir, { recursive: true })
  let files = 0
  let backup = null
  try {
    await extractTar(downloaded.path, extractDir)
    const entries = await readdir(extractDir, { withFileTypes: true })
    let srcRoot = extractDir
    if (entries.length === 1 && entries[0].isDirectory()) srcRoot = join(extractDir, entries[0].name)
    // Archive the version being replaced BEFORE overwriting it.
    backup = await backupInstalled(target, options.fromVersion)
    files = await copyTree(srcRoot, target)
  } finally {
    try { await rm(extractDir, { recursive: true, force: true }) } catch { /* ignore */ }
  }
  // Delete the downloaded installer body and all older packages.
  const removed = await cleanupStaged()
  return { installed: true, version, files, target, backup, removed }
}

