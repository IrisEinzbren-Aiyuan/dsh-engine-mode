import { applyNative } from './lib/native.mjs'
import { applyCapabilities } from './lib/capabilities/index.mjs'
import { dataRoot, readConfigSync } from './lib/customization.mjs'
import { createLogger, setLogger } from './lib/logger.mjs'
import { loadDefineTool, probeEnvironment, writeEnvCache } from './lib/environment.mjs'

export const name = 'dsh-engine-mode-core'
export const inject = ['tools', 'systemPrompt', 'workingDirectory']

// Configure the shared logger from the persisted config before anything else logs.
const bootConfig = readConfigSync()
const logger = setLogger(createLogger({
  dataRoot: dataRoot(),
  enabled: bootConfig.logEnabled,
  level: bootConfig.logLevel,
  console: bootConfig.logConsole,
}))

// Re-probe the current environment on every start so a freshly distributed copy
// rewrites the tool paths it depends on (host runtime + external programs).
let envSnapshot = null
let envCacheFile = null
try {
  envSnapshot = probeEnvironment()
  envCacheFile = writeEnvCache(dataRoot(), envSnapshot)
} catch (error) {
  logger.warn('boot', '环境探测失败', { error: String((error && error.message) || error) })
}

let defineTool
let defineToolSource = null
try {
  const loaded = await loadDefineTool()
  defineTool = loaded.defineTool
  defineToolSource = loaded.source
  logger.info('boot', '插件启动完成', {
    node: process.version,
    defineToolSource,
    dshTools: envSnapshot && envSnapshot.host ? envSnapshot.host.dshTools : null,
    envCache: envCacheFile,
  })
} catch (error) {
  logger.error('boot', '无法加载宿主 defineTool，插件无法注册工具', { error: String((error && error.message) || error), attempts: error && error.attempts })
  throw error
}

function toolNamesForLog(ctx) {
  try {
    const names = ctx && ctx.tools && typeof ctx.tools.names === 'function' ? ctx.tools.names() : undefined
    return Array.isArray(names) ? names.length : undefined
  } catch {
    return undefined
  }
}

export function apply(ctx) {
  applyNative(ctx, defineTool)
  applyCapabilities(ctx, defineTool)
  logger.info('boot', '工具已注册到会话', { visibleTools: toolNamesForLog(ctx) })
}
