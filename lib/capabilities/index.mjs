// Aggregate first-party capability adapters (Zotero / Office / CAD / CAE).
import { applyZotero } from './zotero.mjs'
import { applyOffice } from './office.mjs'
import { applyCad } from './cad.mjs'
import { applyCae } from './cae.mjs'

export function applyCapabilities(ctx, defineTool, deps = {}) {
  applyZotero(ctx, defineTool, deps.zotero)
  applyOffice(ctx, defineTool, deps.office)
  applyCad(ctx, defineTool, deps.cad)
  applyCae(ctx, defineTool, deps.cae)
}

export { applyZotero, applyOffice, applyCad, applyCae }
