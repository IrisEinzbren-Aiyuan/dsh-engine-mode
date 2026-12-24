import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import test from 'node:test'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const home = mkdtempSync(join(tmpdir(), 'dsh-engine-mode-console-'))
process.env.DSH_HOME = home

const { apply } = await import('../lib/console.mjs')

function createHarness(services = {}) {
  const routes = new Map()
  let cleanup
  const webServer = {
    register(route) {
      routes.set(route.path, route)
      return () => routes.delete(route.path)
    },
  }
  const ctx = {
    inject(deps, callback) {
      assert.deepEqual(deps, ['webServer'])
      callback({
        webServer,
        effect(fn) { cleanup = fn(); return cleanup },
        logger: { warn() {} },
      })
    },
    get(name) { return services[name] },
  }
  apply(ctx)
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname
    const route = routes.get(pathname)
    if (!route) { res.writeHead(404); res.end('not found'); return }
    await route.handler(req, res)
  })
  return { routes, server, cleanup }
}

test('console host registers all route handlers and removes them on disposal', () => {
  const harness = createHarness()
  for (const path of [
    '/engine-mode-console/api/state',
    '/engine-mode-console/api/config',
    '/engine-mode-console/api/learn/format',
    '/engine-mode-console/api/learn/style',
    '/engine-mode-console/api/delete',
  ]) assert.ok(harness.routes.has(path), 'missing route ' + path)
  harness.cleanup()
  assert.equal(harness.routes.size, 0)
})

test('console API stores config, distills format and style templates, and deletes them', async (t) => {
  const harness = createHarness()
  await new Promise((resolveListen) => harness.server.listen(0, '127.0.0.1', resolveListen))
  t.after(() => {
    harness.server.close()
    harness.cleanup()
    rmSync(home, { recursive: true, force: true })
  })
  const address = harness.server.address()
  const base = 'http://127.0.0.1:' + address.port + '/engine-mode-console/api'
  async function json(pathname, body, extraHeaders) {
    const headers = { ...(extraHeaders || {}) }
    const init = { method: body === undefined ? 'GET' : 'POST', headers }
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body) }
    const response = await fetch(base + pathname, init)
    return { status: response.status, data: await response.json() }
  }

  let res = await json('/state')
  assert.equal(res.status, 200)
  assert.equal(res.data.config.intentGuard, true)
  assert.equal(res.data.config.reviewLoop, false)
  assert.deepEqual(res.data.formats, [])
  assert.deepEqual(res.data.styles, [])

  res = await json('/config', { intentGuard: false, reviewLoop: true, customInstructions: '论文正文使用中文。' })
  assert.equal(res.status, 200)
  assert.equal(res.data.config.intentGuard, false)
  assert.equal(res.data.config.reviewLoop, true)
  const storedConfig = JSON.parse(readFileSync(join(home, 'engine-mode', 'config.json'), 'utf8'))
  assert.equal(storedConfig.customInstructions, '论文正文使用中文。')
  assert.equal(storedConfig.reviewLoop, true)

  const bad = await json('/config', { intentGuard: 'no' })
  assert.equal(bad.status, 400)
  const badReview = await json('/config', { reviewLoop: 'yes' })
  assert.equal(badReview.status, 400)

  const cross = await json('/config', { intentGuard: false }, { Origin: 'http://evil.example' })
  assert.equal(cross.status, 403)

  const docxPath = join(home, 'reference.docx')
  execFileSync('python', [
    '-c',
    "import importlib.util,sys; spec=importlib.util.spec_from_file_location('td','test/test_docx_profile.py'); m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m); m.create_docx(sys.argv[1])",
    docxPath,
  ], { cwd: ROOT })
  const docxBase64 = readFileSync(docxPath).toString('base64')
  res = await json('/learn/format', { name: '学校论文模板', fileName: 'reference.docx', dataBase64: docxBase64 })
  assert.equal(res.status, 200, JSON.stringify(res.data))
  const formatId = res.data.entry.id
  assert.match(formatId, /^fmt-/)
  assert.ok(res.data.entry.summary.styles >= 1)
  assert.ok(existsSync(join(home, 'engine-mode', 'formats', 'profiles', formatId + '.json')))
  const invalidFormat = await json('/learn/format', { name: 'bad', fileName: 'bad.docx', dataBase64: Buffer.from('not a docx').toString('base64') })
  assert.equal(invalidFormat.status, 400)

  // PDF fixtures: layout profile for paper format and extracted text for style
  const makePdf = join(home, 'make_pdf.py')
  const pdfPath = join(home, 'sample.pdf')
  writeFileSync(makePdf, [
    'import sys',
    'import pymupdf as fitz',
    'doc = fitz.open()',
    'page = doc.new_page(width=595, height=842)',
    "page.insert_text((72, 72), 'Sample Paper Title', fontsize=18, fontname='helv')",
    "page.insert_textbox(fitz.Rect(72, 110, 523, 400), 'This is the first sentence of the sample paper. This is the second sentence, written for the style sample. A third sentence follows with clear connective words. Finally, this is the fourth sentence of the sample text.', fontsize=12, fontname='helv')",
    'doc.save(sys.argv[1])',
    'doc.close()',
  ].join('\n'), 'utf8')
  execFileSync('python', [makePdf, pdfPath], { cwd: ROOT })
  const pdfBase64 = readFileSync(pdfPath).toString('base64')
  res = await json('/learn/format', { name: 'PDF 格式模板', fileName: 'template.pdf', dataBase64: pdfBase64 })
  assert.equal(res.status, 200, JSON.stringify(res.data))
  const pdfFormatId = res.data.entry.id
  assert.match(pdfFormatId, /^fmt-/)
  assert.ok(res.data.entry.summary.styles >= 1)
  assert.ok(res.data.entry.summary.sections >= 1)
  assert.ok(existsSync(join(home, 'engine-mode', 'formats', 'sources', pdfFormatId + '.pdf')))
  assert.ok(existsSync(join(home, 'engine-mode', 'formats', 'profiles', pdfFormatId + '.json')))
  const invalidPdf = await json('/learn/format', { name: 'bad pdf', fileName: 'bad.pdf', dataBase64: Buffer.from('not a pdf').toString('base64') })
  assert.equal(invalidPdf.status, 400)

  const sample = join(home, 'sample.txt')
  writeFileSync(sample, '工程写作应当先陈述目标，再给出证据和限制条件。每个结论都需要可核验的依据。清晰的段落节奏有助于读者理解论证过程。最后应当列出下一步工作。', 'utf8')
  res = await json('/learn/style', { name: '中文风格', fileName: 'sample.txt', dataBase64: readFileSync(sample).toString('base64') })
  assert.equal(res.status, 200, JSON.stringify(res.data))
  const styleId = res.data.entry.id
  assert.match(styleId, /^sty-/)
  assert.ok(res.data.entry.summary.characters > 0)

  res = await json('/learn/style', { name: 'PDF 风格', fileName: 'sample.pdf', dataBase64: pdfBase64 })
  assert.equal(res.status, 200, JSON.stringify(res.data))
  const pdfStyleId = res.data.entry.id
  assert.match(pdfStyleId, /^sty-/)
  assert.ok(res.data.entry.summary.characters > 0)
  assert.ok(existsSync(join(home, 'engine-mode', 'styles', 'profiles', pdfStyleId + '.json')))

  res = await json('/config', { defaultFormatProfileId: formatId, defaultStyleProfileId: styleId })
  assert.equal(res.status, 200)
  assert.equal(res.data.config.defaultFormatProfileId, formatId)
  res = await json('/state')
  assert.equal(res.data.formats.length, 2)
  assert.equal(res.data.styles.length, 2)

  res = await json('/delete', { kind: 'style', id: styleId })
  assert.equal(res.status, 200)
  res = await json('/delete', { kind: 'style', id: pdfStyleId })
  assert.equal(res.status, 200)
  res = await json('/state')
  assert.equal(res.data.styles.length, 0)
  assert.equal(res.data.config.defaultStyleProfileId, '')
  assert.equal(res.data.config.defaultFormatProfileId, formatId)
  assert.equal(existsSync(join(home, 'engine-mode', 'styles', 'profiles', styleId + '.json')), false)

  res = await json('/delete', { kind: 'format', id: formatId })
  assert.equal(res.status, 200)
  res = await json('/delete', { kind: 'format', id: pdfFormatId })
  assert.equal(res.status, 200)
  res = await json('/state')
  assert.equal(res.data.formats.length, 0)
  assert.equal(res.data.config.defaultFormatProfileId, '')
})

test('client bundle registers a sidebar row and matching main page and cleans up', async () => {
  const vm = await import('node:vm')
  const code = readFileSync(join(ROOT, 'client.js'), 'utf8')
  let definition
  const sandbox = { window: { __ModuleLoader__: { load(def) { definition = def } } } }
  vm.runInNewContext(code, sandbox)
  assert.equal(definition.id, 'dsh-engine-mode')
  const React = { createElement() { return {} }, useState() {}, useEffect() {}, useRef() { return { current: true } } }
  const plugin = definition.factory((name) => { assert.equal(name, 'react'); return React })
  assert.deepEqual(Array.from(plugin.inject), ['slots', 'layout'])
  const registered = []
  const disposed = []
  let selected = 'other'
  const ctx = {
    slots: {
      inject(name, callback) { assert.ok(['main', 'sidebar.panellist'].includes(name)); return callback() },
      register(spec, component) { registered.push({ spec, component }); return () => disposed.push(spec.name) },
    },
    layout: { panelInfo: { getSnapshot() { return { activePanelId: selected } } }, selectPanel(id) { selected = id } },
  }
  const cleanup = plugin.apply(ctx)
  assert.deepEqual(registered.map((item) => item.spec.name).sort(), ['main', 'sidebar.panellist'])
  const main = registered.find((item) => item.spec.name === 'main')
  const row = registered.find((item) => item.spec.name === 'sidebar.panellist')
  assert.equal(main.spec.key, row.spec.id)
  assert.equal(row.spec.label, '工程模式')
  assert.equal(typeof row.component, 'function')
  assert.equal(typeof main.component, 'function')
  cleanup()
  assert.equal(disposed.length, 2)
  assert.equal(selected, 'other')
})

test('model-enhanced distillation calls the default DSH model and stores the structured guide', async (t) => {
  const modelHome = mkdtempSync(join(tmpdir(), 'dsh-engine-mode-model-'))
  process.env.DSH_HOME = modelHome
  const calls = []
  const services = {
    agentDefaultModel: { currentSelection: () => ({ provider: 'mock-provider', model: 'mock-model' }) },
    llm: {
      async *stream(options) {
        calls.push(options)
        const isFormat = options.system.indexOf('论文格式') >= 0
        const payload = isFormat
          ? { overview: 'mock format guide', typographyRules: ['body 12pt'], layoutRules: [], structureRules: [], warnings: [] }
          : { tone: 'clear and direct', sentencePatterns: ['short to medium'], paragraphStructure: [], diction: [], rhetoricalMoves: [], writingChecklist: ['preserve citations'], caveats: [] }
        const fence = String.fromCharCode(96).repeat(3)
        yield { type: 'text-delta', text: fence + 'json\n' + JSON.stringify(payload) + '\n' + fence }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    },
  }
  const harness = createHarness(services)
  await new Promise((resolveListen) => harness.server.listen(0, '127.0.0.1', resolveListen))
  t.after(() => {
    harness.server.close()
    harness.cleanup()
    rmSync(modelHome, { recursive: true, force: true })
  })
  const address = harness.server.address()
  const base = 'http://127.0.0.1:' + address.port + '/engine-mode-console/api'
  async function json(pathname, body) {
    const init = { method: body === undefined ? 'GET' : 'POST', headers: {} }
    if (body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body) }
    const response = await fetch(base + pathname, init)
    return { status: response.status, data: await response.json() }
  }
  let res = await json('/state')
  assert.equal(res.data.llm.available, true)
  assert.equal(res.data.llm.provider, 'mock-provider')
  assert.equal(res.data.llm.model, 'mock-model')

  const sample = join(modelHome, 'sample.txt')
  writeFileSync(sample, '工程写作应当先陈述目标，再给出证据和限制条件。每个结论都需要可核验的依据。清晰的段落节奏有助于读者理解论证过程。最后应当列出下一步工作。', 'utf8')
  res = await json('/learn/style', { name: '模型增强风格', fileName: 'sample.txt', dataBase64: readFileSync(sample).toString('base64'), useModel: true })
  assert.equal(res.status, 200, JSON.stringify(res.data))
  assert.equal(res.data.entry.modelEnhanced, true)
  assert.equal(res.data.entry.model, 'mock-provider/mock-model')
  const profile = JSON.parse(readFileSync(join(modelHome, 'engine-mode', 'styles', 'profiles', res.data.entry.id + '.json'), 'utf8'))
  assert.equal(profile.modelDistillation.provider, 'mock-provider')
  assert.equal(profile.modelDistillation.model, 'mock-model')
  assert.equal(profile.modelDistillation.guide.tone, 'clear and direct')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].provider, 'mock-provider')
  assert.equal(calls[0].model, 'mock-model')
  assert.ok(calls[0].messages[0].content[0].text.includes('样文片段'))

  const makePdf = join(modelHome, 'make_pdf.py')
  const pdfPath = join(modelHome, 'format.pdf')
  writeFileSync(makePdf, [
    'import sys',
    'import pymupdf as fitz',
    'doc = fitz.open()',
    'page = doc.new_page(width=595, height=842)',
    "page.insert_text((72, 72), 'Sample Paper Title', fontsize=18, fontname='helv')",
    "page.insert_textbox(fitz.Rect(72, 110, 523, 400), 'This is the first sentence of the sample paper. This is the second sentence, written for the style sample. A third sentence follows with clear connective words. Finally, this is the fourth sentence of the sample text.', fontsize=12, fontname='helv')",
    'doc.save(sys.argv[1])',
    'doc.close()',
  ].join('\n'), 'utf8')
  execFileSync('python', [makePdf, pdfPath], { cwd: ROOT })
  res = await json('/learn/format', { name: '模型增强格式', fileName: 'format.pdf', dataBase64: readFileSync(pdfPath).toString('base64'), useModel: true })
  assert.equal(res.status, 200, JSON.stringify(res.data))
  assert.equal(res.data.entry.modelEnhanced, true)
  assert.equal(res.data.entry.model, 'mock-provider/mock-model')
  const formatProfile = JSON.parse(readFileSync(join(modelHome, 'engine-mode', 'formats', 'profiles', res.data.entry.id + '.json'), 'utf8'))
  assert.equal(formatProfile.modelDistillation.guide.overview, 'mock format guide')
  assert.equal(calls.length, 2)

  res = await json('/state')
  assert.equal(res.data.formats.some((item) => item.modelEnhanced === true), true)
  assert.equal(res.data.styles.some((item) => item.modelEnhanced === true), true)
})
