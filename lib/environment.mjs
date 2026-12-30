import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// External programs the plugin (or its capability adapters) may invoke on this machine.
export const EXTERNAL_TOOL_NAMES = ['node', 'git', 'powershell', 'pwsh', 'python', 'py', 'abaqus', 'dotnet']

function dirUrl(dir) {
  const withSep = /[\\/]$/.test(dir) ? dir : dir + (process.platform === 'win32' ? '\\' : '/')
  return pathToFileURL(withSep)
}

function firstLine(error) {
  return String(error && error.message ? error.message : error).split('\n')[0]
}

function safeResourcesPath() {
  try { return process.resourcesPath || null } catch { return null }
}

/** Directories that may contain the DSH runtime (Electron `resources` dir). */
export function resourcesDirs() {
  const dirs = []
  try { if (process.resourcesPath) dirs.push(process.resourcesPath) } catch { /* ignore */ }
  try { if (process.execPath) dirs.push(join(dirname(process.execPath), 'resources')) } catch { /* ignore */ }
  return [...new Set(dirs.filter(Boolean))]
}

/** Candidate file URLs for the host `@deepseek-ai/dsh-tools` (inside app.asar or unpacked). */
export function dshToolsCandidates() {
  const out = []
  for (const resources of resourcesDirs()) {
    for (const asar of ['app.asar', 'app.asar.unpacked']) {
      try {
        out.push(new URL(asar + '/dsh/node_modules/@deepseek-ai/dsh-tools/lib/index.js', dirUrl(resources)).href)
      } catch { /* ignore malformed base */ }
    }
  }
  return out
}

/**
 * Load the host's real `defineTool` from the running DSH runtime.
 * Profile-installed plugins cannot resolve `@deepseek-ai/*` with native ESM (those
 * live inside the host app.asar), so we import the host package by absolute asar URL.
 */
export async function loadDefineTool() {
  const attempts = []
  for (const spec of [...dshToolsCandidates(), '@deepseek-ai/dsh-tools']) {
    try {
      const mod = await import(spec)
      if (mod && typeof mod.defineTool === 'function') return { defineTool: mod.defineTool, source: spec }
      attempts.push(spec + ': defineTool export not found')
    } catch (error) {
      attempts.push(spec + ': ' + firstLine(error))
    }
  }
  const error = new Error('dsh-engine-mode: 无法从宿主运行时加载 @deepseek-ai/dsh-tools 的 defineTool。尝试过的位置：\n' + attempts.join('\n'))
  error.attempts = attempts
  throw error
}

function existsAsarPath(url) {
  try { return existsSync(fileURLToPath(url)) } catch { return false }
}

function which(name) {
  try {
    const cmd = process.platform === 'win32' ? 'where' : 'which'
    const out = execFileSync(cmd, [name], { timeout: 3000, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
    return String(out).split(/\r?\n/).map((line) => line.trim()).filter(Boolean)[0] || null
  } catch {
    return null
  }
}

/** Probe the host DSH runtime paths (resources dir + app.asar + dsh-tools entry). */
export function probeHostRuntime() {
  const resources = resourcesDirs()
  const appAsar = resources
    .map((resourcesDir) => join(resourcesDir, 'app.asar'))
    .find((candidate) => { try { return existsSync(candidate) } catch { return false } }) || null
  const dshTools = dshToolsCandidates().find(existsAsarPath) || null
  return { resourcesDirs: resources, resourcesPath: safeResourcesPath(), appAsar, dshTools }
}

/** Probe external tool executables on PATH (best effort, null when absent). */
export function probeExternalTools(names = EXTERNAL_TOOL_NAMES) {
  const tools = {}
  for (const name of names) tools[name] = which(name)
  return tools
}

/** Build a full environment snapshot for the current machine. */
export function probeEnvironment() {
  return {
    schemaVersion: 1,
    probedAt: new Date().toISOString(),
    platform: process.platform,
    arch: process.arch,
    node: process.version,
    execPath: (() => { try { return process.execPath || null } catch { return null } })(),
    host: probeHostRuntime(),
    external: probeExternalTools(),
  }
}

/** Persist the environment snapshot to <dataRoot>/environment.json (atomic, best effort). */
export function writeEnvCache(dataRoot, snapshot) {
  const file = join(dataRoot, 'environment.json')
  try {
    mkdirSync(dataRoot, { recursive: true })
    const tmp = file + '.' + process.pid + '.tmp'
    writeFileSync(tmp, JSON.stringify(snapshot, null, 2) + '\n', 'utf8')
    renameSync(tmp, file)
  } catch { /* best effort */ }
  return file
}

export function readEnvCache(dataRoot) {
  try { return JSON.parse(readFileSync(join(dataRoot, 'environment.json'), 'utf8')) } catch { return null }
}

export function environmentFilePath(dataRoot) {
  return join(dataRoot, 'environment.json')
}
