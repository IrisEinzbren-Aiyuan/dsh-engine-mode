// GitHub auto-update: version comparison, latest-release check, and download of
// the release package into a local staging folder. This module never overwrites
// the running plugin files; applying an update is "download to staging + restart
// DSH". The upstream repo is public, so checks use the unauthenticated API and
// no credential is stored.
import { readdir, stat, mkdir, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { dataRoot } from './customization.mjs'

export const UPSTREAM_REPO = 'IrisEinzbren-Aiyuan/dsh-engine-mode'
export const DEFAULT_TIMEOUT_MS = 12000
const API_LATEST = `https://api.github.com/repos/${UPSTREAM_REPO}/releases/latest`
// Only these hosts may serve a downloaded release package (guards SSRF if the
// release metadata were ever tampered with).
const ALLOWED_HOSTS = ['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com', 'codeload.github.com', 'githubusercontent.com']

const PACKAGE_JSON = fileURLToPath(new URL('../package.json', import.meta.url))

/** The folder where downloaded update packages are staged for a later restart. */
export function updatesRoot() {
  return join(dataRoot(), 'updates')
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
