import { defineTool } from '@deepseek-ai/dsh-tools'
import { applyNative } from './lib/native.mjs'
import { applyCapabilities } from './lib/capabilities/index.mjs'

export const name = 'dsh-engine-mode-core'
export const inject = ['tools', 'systemPrompt', 'workingDirectory']

export function apply(ctx) {
  applyNative(ctx, defineTool)
  applyCapabilities(ctx, defineTool)
}
