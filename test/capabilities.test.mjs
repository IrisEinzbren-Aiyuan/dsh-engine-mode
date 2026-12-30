import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { safeResolve, clampInt } from '../lib/capabilities/shared.mjs'
import { buildApiUrl, buildSearchUrl, mapItem, applyZotero } from '../lib/capabilities/zotero.mjs'
import { psQuote, buildStatusScript, buildReadScript, buildRenderScript, buildEditScript, validateEditOps, applyOffice, officeAvailable } from '../lib/capabilities/office.mjs'
import { validateCadOps, buildCadRunScript, buildCadProbeScript, applyCad, CAD_OPS } from '../lib/capabilities/cad.mjs'
import { encodeRequest, decodeResponse, applyCae, resolveCaeOptions } from '../lib/capabilities/cae.mjs'
import { applyCapabilities } from '../lib/capabilities/index.mjs'
import { normalizeConfig } from '../lib/customization.mjs'

function makeCtx() {
  const tools = []
  return {
    _tools: tools,
    tools: { register: (spec) => tools.push(spec) },
    workingDirectory: { ensure: async () => tmpdir() },
  }
}
const identity = (spec) => spec
const names = (ctx) => ctx._tools.map((t) => t.name)
const tool = (ctx, name) => ctx._tools.find((t) => t.name === name)

test('shared: safeResolve rejects escapes and clamps ints', () => {
  assert.equal(clampInt('5', 1, 10, 3), 5)
  assert.equal(clampInt('99', 1, 10, 3), 10)
  assert.equal(clampInt('x', 1, 10, 3), 3)
  assert.equal(safeResolve(tmpdir(), 'a/b.docx').endsWith('a/b.docx') || safeResolve(tmpdir(), 'a/b.docx').includes('b.docx'), true)
  assert.throws(() => safeResolve(tmpdir(), '/etc/passwd'))
  assert.throws(() => safeResolve(tmpdir(), 'C:/x'))
  assert.throws(() => safeResolve(tmpdir(), '../x'))
})

test('zotero: url building and item mapping', () => {
  assert.equal(buildApiUrl('http://h/api/', '/users/0/items', { format: 'json', limit: 1 }), 'http://h/api/users/0/items?format=json&limit=1')
  const url = buildSearchUrl('http://h/api', { q: 'ml', collection: 'ABC', limit: 5 })
  assert.ok(url.includes('/users/0/collections/ABC/items'))
  assert.ok(url.includes('q=ml'))
  const mapped = mapItem({ key: 'K1', version: 3, data: { itemType: 'journalArticle', title: 'T', creators: [{ lastName: 'Li', firstName: 'Ming' }], tags: [{ tag: 'x' }], DOI: '10.1/x' } })
  assert.equal(mapped.key, 'K1')
  assert.equal(mapped.title, 'T')
  assert.deepEqual(mapped.creators, ['Ming Li'])
  assert.deepEqual(mapped.tags, ['x'])
  assert.equal(mapped.doi, '10.1/x')
})

test('zotero: registers tools and ping/search work with injected fetch', async () => {
  const ctx = makeCtx()
  const fetchImpl = async (url) => ({
    ok: true,
    status: 200,
    json: async () => (url.includes('/items?') && url.includes('q=') ? [{ key: 'K1', data: { itemType: 'journalArticle', title: 'T', creators: [{ lastName: 'Li', firstName: 'Ming' }] } }] : []),
    text: async () => '',
  })
  applyZotero(ctx, identity, { baseUrl: 'http://h/api', fetch: fetchImpl })
  assert.deepEqual(names(ctx).sort(), ['zotero_children', 'zotero_collections', 'zotero_export', 'zotero_item', 'zotero_ping', 'zotero_search'].sort())
  const ping = await tool(ctx, 'zotero_ping').execute({}, {})
  assert.equal(ping.ok, true)
  const search = await tool(ctx, 'zotero_search').execute({ q: 'ml' }, {})
  assert.equal(search.count, 1)
  assert.equal(search.items[0].title, 'T')
  const down = makeCtx()
  applyZotero(down, identity, { fetch: async () => { throw new Error('refused') } })
  const offline = await tool(down, 'zotero_ping').execute({}, {})
  assert.equal(offline.ok, false)
  assert.equal(offline.reachable, false)
})

test('office: script builders and edit validation', () => {
  assert.equal(psQuote("a'b"), "'a''b'")
  assert.ok(buildStatusScript().includes('Excel.Application'))
  assert.ok(buildStatusScript().includes('PowerPoint.Application'))
  assert.ok(buildReadScript('/x/a.docx').includes('Word.Application'))
  assert.ok(buildRenderScript('/x/a.docx', '/x/a.pdf').includes('ExportAsFixedFormat'))
  assert.ok(buildEditScript('/x/a.docx', [{ op: 'replace', find: 'a', replace: 'b' }]).includes('Find.Execute'))
  assert.throws(() => validateEditOps([]))
  assert.throws(() => validateEditOps([{ op: 'nuke' }]))
})

test('office: registers tools; edit requires approve', async () => {
  const ctx = makeCtx()
  applyOffice(ctx, identity, { runPowershell: async () => ({ ok: true, apps: [] }) })
  assert.deepEqual(names(ctx).sort(), ['office_edit', 'office_help', 'office_read', 'office_render', 'office_status'].sort())
  const status = await tool(ctx, 'office_status').execute({}, {})
  assert.ok(status.ok === true || status.reason === 'non-windows')
  if (officeAvailable()) {
    await assert.rejects(() => tool(ctx, 'office_edit').execute({ path: 'a.docx', ops: [{ op: 'appendParagraph', text: 'x' }] }, {}))
  }
})

test('cad: op validation and script builders', () => {
  assert.equal(validateCadOps('autocad', [{ op: 'open', path: 'a.dwg' }]).length, 1)
  assert.ok(buildCadRunScript('solidworks', [{ op: 'open', path: 'a.sldprt' }]).includes('OpenDoc6'))
  assert.ok(buildCadRunScript('autocad', [{ op: 'open', path: 'a.dwg' }]).includes('Documents.Open'))
  assert.ok(buildCadProbeScript().includes('SldWorks.Application'))
  assert.throws(() => validateCadOps('autocad', [{ op: 'extrude' }]))
  assert.throws(() => validateCadOps('solidworks', [{ op: 'open' }]))
  assert.deepEqual(CAD_OPS.solidworks, ['open', 'mass_properties', 'geometry_report', 'verify', 'session', 'save_as'])
  assert.ok(buildCadRunScript('solidworks', [{ op: 'geometry_report' }]).includes('geometry_report'))
  assert.ok(buildCadRunScript('autocad', [{ op: 'session' }]).includes('session'))
})

test('cad: registers tools; save_as requires approve', async () => {
  const ctx = makeCtx()
  applyCad(ctx, identity, { runPowershell: async () => ({ ok: true, results: [] }) })
  assert.deepEqual(names(ctx).sort(), ['cad_help', 'cad_probe', 'cad_run'].sort())
  if (process.platform === 'win32') {
    await assert.rejects(() => tool(ctx, 'cad_run').execute({ app: 'autocad', ops: [{ op: 'save_as', path: 'a.dwg' }] }, {}))
  }
})

test('cae: framing and bridge calls', async () => {
  assert.equal(encodeRequest({ id: 1, cmd: 'ping', args: {} }), '{"id":1,"cmd":"ping","args":{}}\n')
  assert.deepEqual(decodeResponse('{"ok":true}\n'), { ok: true })
  const ctx = makeCtx()
  applyCae(ctx, identity, { request: async () => ({ ok: true, pong: true }) })
  assert.deepEqual(names(ctx).sort(), ['cae_model_info', 'cae_odb', 'cae_ping', 'cae_run', 'cae_status', 'cae_submit'].sort())
  const ping = await tool(ctx, 'cae_ping').execute({}, {})
  assert.equal(ping.ok, true)
  assert.equal(ping.cmd, 'ping')
  await assert.rejects(() => tool(ctx, 'cae_run').execute({ code: 'print(1)' }, {}))
})

test('cae: connection failure is BLOCKED, not thrown', async () => {
  const ctx = makeCtx()
  applyCae(ctx, identity, { request: async () => { throw new Error('ECONNREFUSED') } })
  const ping = await tool(ctx, 'cae_ping').execute({}, {})
  assert.equal(ping.ok, false)
  assert.equal(ping.blocked, true)
  assert.match(ping.error, /ECONNREFUSED/)
})

test('resolveCaeOptions honors env overrides', () => {
  const saved = process.env.CAE_PORT
  process.env.CAE_PORT = '5000'
  try {
    assert.equal(resolveCaeOptions().port, 5000)
  } finally {
    if (saved === undefined) delete process.env.CAE_PORT
    else process.env.CAE_PORT = saved
  }
})

test('aggregate applyCapabilities registers 20 first-party tools', () => {
  const ctx = makeCtx()
  applyCapabilities(ctx, identity, {})
  const all = names(ctx)
  assert.equal(all.length, 20)
  for (const expected of ['zotero_ping', 'office_status', 'cad_probe', 'cae_ping']) assert.ok(all.includes(expected), `missing ${expected}`)
})

test('config: reviewStrictness defaults to 2 and clamps to 1-4', () => {
  assert.equal(normalizeConfig(null).reviewStrictness, 2)
  assert.equal(normalizeConfig({ reviewStrictness: 4 }).reviewStrictness, 4)
  assert.equal(normalizeConfig({ reviewStrictness: 99 }).reviewStrictness, 4)
  assert.equal(normalizeConfig({ reviewStrictness: 0 }).reviewStrictness, 1)
  assert.equal(normalizeConfig({ reviewStrictness: 'x' }).reviewStrictness, 2)
  // reviewLevel slider (0 off / 1 宽松 / 2 适度 / 3 严格)
  assert.equal(normalizeConfig(null).reviewLevel, 0)
  assert.equal(normalizeConfig({ reviewLevel: 3 }).reviewLevel, 3)
  assert.equal(normalizeConfig({ reviewLevel: 9 }).reviewLevel, 3)
  assert.equal(normalizeConfig({ reviewLevel: 0 }).reviewLoop, false)
  assert.equal(normalizeConfig({ reviewLevel: 2 }).reviewLoop, true)
  // logTier slider (0 off / 1 error / 2 warn / 3 info / 4 debug)
  assert.equal(normalizeConfig(null).logTier, 3)
  assert.equal(normalizeConfig({ logTier: 0 }).logEnabled, false)
  assert.equal(normalizeConfig({ logTier: 4 }).logLevel, 'debug')
  assert.equal(normalizeConfig({ logTier: 9 }).logTier, 4)
})
