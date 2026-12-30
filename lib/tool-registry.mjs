import { getLogger } from './logger.mjs'

/**
 * Whether this context already exposes a tool with the same name (registered by
 * another plugin). Uses the DSH tools service when available; a context without
 * `names`/`get` (e.g. a test mock) is treated as "no collision".
 */
export function isToolNameTaken(ctx, name) {
  try {
    const tools = ctx && ctx.tools
    if (!tools) return false
    if (typeof tools.names === 'function') {
      const names = tools.names()
      if (Array.isArray(names) && names.includes(name)) return true
    }
    if (typeof tools.get === 'function') {
      try { if (tools.get(name) != null) return true } catch { /* scope required */ }
    }
  } catch { /* ignore */ }
  return false
}

export function isDuplicateToolError(error) {
  return /already registered/i.test(String(error && error.message ? error.message : error))
}

/**
 * Register a tool unless another plugin already registered the same name.
 * On a same-name collision the plugin's own tool is skipped (kept compatible),
 * and the decision is logged. Other (non-duplicate) registration errors rethrow.
 * @returns true when registered, false when skipped as a duplicate.
 */
export function skipDuplicateOrThrow(ctx, name, doRegister) {
  const log = getLogger()
  if (isToolNameTaken(ctx, name)) {
    log.warn('tools', '其它插件已注册同名工具，跳过本插件同名工具以保持兼容', { name })
    return false
  }
  try {
    doRegister()
    log.debug('tools', 'registered tool', { name })
    return true
  } catch (error) {
    if (isDuplicateToolError(error)) {
      log.warn('tools', '注册时发现同名工具，已跳过本插件工具', { name })
      return false
    }
    throw error
  }
}
