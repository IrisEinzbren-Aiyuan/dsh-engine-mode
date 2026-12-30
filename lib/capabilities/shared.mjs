// First-party capability helpers. No third-party dependencies: only Node built-ins.
import { isAbsolute, resolve, sep } from 'node:path'
import { withUsageLog } from '../logger.mjs'
import { skipDuplicateOrThrow } from '../tool-registry.mjs'

export const jsonOutput = {
  schema: { type: 'json' },
  render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
}

// Register a tool through the DSH host `defineTool` contract used by lib/native.mjs.
export function makeRegister(ctx, defineTool) {
  return (name, description, parameters, execute, options = {}) => {
    skipDuplicateOrThrow(ctx, name, () => ctx.tools.register(defineTool({ name, description, parameters, output: jsonOutput, execute: withUsageLog(name, execute), ...options })))
  }
}

// Resolve a user-supplied relative path inside the session workspace and reject escapes.
export function safeResolve(root, value, label = 'path') {
  const text = String(value ?? '')
  if (!text || text.includes('\0') || isAbsolute(text) || /^[A-Za-z]:/.test(text) || text.split(/[\\/]/).includes('..')) {
    throw new Error(`Unsafe ${label}: ${text}`)
  }
  const rootResolved = resolve(root)
  const full = resolve(rootResolved, text)
  if (full !== rootResolved && !full.startsWith(rootResolved + sep)) throw new Error(`Path escapes workspace: ${text}`)
  return full
}

export function clampInt(value, min, max, fallback) {
  const n = Number.parseInt(value, 10)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

export async function fetchWithTimeout(url, { timeoutMs = 8000, fetchImpl = globalThis.fetch, ...init } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

export function nowIso() {
  return new Date().toISOString()
}
