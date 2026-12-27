import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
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
    '/engine-mode-console/api/teams',
    '/engine-mode-console/api/team',
    '/engine-mode-console/api/update',
    '/engine-mode-console/api/update/download',
    '/engine-mode-console/api/update/apply',
  ]) assert.ok(harness.routes.has(path), 'missing route ' + path)
  assert.equal(harness.routes.has('/engine-mode-console/api/learn/format'), false)
  assert.equal(harness.routes.has('/engine-mode-console/api/learn/style'), false)
  assert.equal(harness.routes.has('/engine-mode-console/api/delete'), false)
  harness.cleanup()
  assert.equal(harness.routes.size, 0)
})

test('console API stores config and scans the template folder without touching it', async (t) => {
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
  assert.equal(res.data.config.templateFolder, '')
  assert.equal(res.data.config.autoUpdate, false)
  assert.equal(typeof res.data.version, 'string')
  assert.deepEqual(res.data.templates, [])

  // Prepare a template folder with two templates plus one ignored non-template file.
  const folder = join(home, 'templates')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, '学校论文模板.docx'), 'docx-bytes')
  writeFileSync(join(folder, '期刊模板.pdf'), '%PDF-1.7')
  writeFileSync(join(folder, 'notes.txt'), 'ignored')

  res = await json('/config', { intentGuard: false, reviewLoop: true, customInstructions: '论文正文使用中文。', templateFolder: folder })
  assert.equal(res.status, 200, JSON.stringify(res.data))
  assert.equal(res.data.config.intentGuard, false)
  assert.equal(res.data.config.reviewLoop, true)
  assert.equal(res.data.config.templateFolder, folder)
  const storedConfig = JSON.parse(readFileSync(join(home, 'engine-mode', 'config.json'), 'utf8'))
  assert.equal(storedConfig.customInstructions, '论文正文使用中文。')
  assert.equal(storedConfig.reviewLoop, true)
  assert.equal(storedConfig.templateFolder, folder)

  res = await json('/state')
  assert.equal(res.status, 200)
  assert.equal(res.data.config.templateFolder, folder)
  assert.equal(res.data.templates.length, 2)
  assert.deepEqual(res.data.templates.map((item) => item.name).sort(), ['学校论文模板.docx', '期刊模板.pdf'].sort())
  // Original template files are untouched.
  assert.ok(existsSync(join(folder, '学校论文模板.docx')))

  // Validation errors.
  assert.equal((await json('/config', { intentGuard: 'no' })).status, 400)
  assert.equal((await json('/config', { reviewLoop: 'yes' })).status, 400)
  assert.equal((await json('/config', { customInstructions: 'x'.repeat(8001) })).status, 400)
  assert.equal((await json('/config', { templateFolder: 123 })).status, 400)
  assert.equal((await json('/config', { autoUpdate: 'yes' })).status, 400)
  assert.equal((await json('/config', { templateFolder: 'relative/path' })).status, 400)
  assert.equal((await json('/config', { templateFolder: join(home, 'does-not-exist') })).status, 400)
  const aFile = join(home, 'a-file.txt')
  writeFileSync(aFile, 'x')
  assert.equal((await json('/config', { templateFolder: aFile })).status, 400)

  // Cross-origin rejected.
  const cross = await json('/config', { intentGuard: false }, { Origin: 'http://evil.example' })
  assert.equal(cross.status, 403)

  // Clearing the folder is allowed.
  res = await json('/config', { templateFolder: '' })
  assert.equal(res.status, 200)
  assert.equal(res.data.config.templateFolder, '')

  // autoUpdate toggles and persists as a boolean.
  res = await json('/config', { autoUpdate: true })
  assert.equal(res.status, 200)
  assert.equal(res.data.config.autoUpdate, true)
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

test('console team routes list and read workspace teams scoped to the session', async (t) => {
  const workspace = mkdtempSync(join(tmpdir(), 'engine-teams-ws-'))
  const sessionId = 'sess-abc'
  const harness = createHarness({ sessions: { get: (id) => (id === sessionId ? { header: { cwd: workspace } } : undefined) } })
  await new Promise((resolveListen) => harness.server.listen(0, '127.0.0.1', resolveListen))
  t.after(() => {
    harness.server.close()
    harness.cleanup()
    rmSync(workspace, { recursive: true, force: true })
  })
  const base = 'http://127.0.0.1:' + harness.server.address().port + '/engine-mode-console/api'
  async function get(pathname) {
    const response = await fetch(base + pathname)
    return { status: response.status, data: await response.json() }
  }

  const teamsDir = join(workspace, '.dsh-engine-mode', 'teams')
  mkdirSync(teamsDir, { recursive: true })
  writeFileSync(join(teamsDir, 'team-01.json'), JSON.stringify({
    schemaVersion: 1, id: 'team-01', title: '轴承座设计', status: 'active',
    members: ['cad', 'reviewer'],
    messages: [
      { id: 'm1', from: 'cad', to: 'reviewer', subject: '模型就绪', body: '请审查', at: '2026-01-01T00:00:00.000Z' },
      { id: 'm2', from: 'cad', to: '*', subject: '决策', body: 'QT500-7', at: '2026-01-01T00:01:00.000Z' },
    ],
    artifacts: [{ name: 'model', path: '/x/model.step', from: 'cad', sha256: 'a'.repeat(64), at: '2026-01-01T00:00:30.000Z' }],
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:01:00.000Z',
  }), 'utf8')

  let res = await get('/teams?sessionId=' + sessionId)
  assert.equal(res.status, 200)
  assert.equal(res.data.ok, true)
  assert.equal(res.data.teams.length, 1)
  assert.equal(res.data.teams[0].id, 'team-01')
  assert.equal(res.data.teams[0].messageCount, 2)
  assert.deepEqual(res.data.teams[0].members, ['cad', 'reviewer'])

  res = await get('/team?sessionId=' + sessionId + '&teamId=team-01')
  assert.equal(res.status, 200)
  assert.equal(res.data.team.title, '轴承座设计')
  assert.equal(res.data.team.messages[1].broadcast, true)
  assert.equal(res.data.team.artifacts[0].name, 'model')

  assert.equal((await get('/teams')).status, 400)
  assert.equal((await get('/teams?sessionId=unknown')).status, 400)
  assert.equal((await get('/team?sessionId=' + sessionId + '&teamId=..%2Fescape')).status, 400)
  assert.equal((await get('/team?sessionId=' + sessionId + '&teamId=team-99')).status, 404)
})

test('client bundle registers the right sidebar team visualization for sidebar-right hosts', async () => {
  const vm = await import('node:vm')
  const code = readFileSync(join(ROOT, 'client.js'), 'utf8')
  let definition
  const sandbox = { window: { __ModuleLoader__: { load(def) { definition = def } } } }
  vm.runInNewContext(code, sandbox)
  const React = { createElement() { return {} }, useState() {}, useEffect() {}, useRef() { return { current: null } } }
  const plugin = definition.factory((name) => { assert.equal(name, 'react'); return React })

  const tabDefs = []
  const nativeRegs = []
  const native = {
    effect(fn) { return fn() },
    sidebarRightTabs: { register(def) { tabDefs.push(def); return () => {} } },
    sidebarRight: { openResource() {}, openTab() {} },
    slots: {
      inject(name, callback) { assert.ok(['sidebar.right.pane.tab', 'conversation.session.header.actions'].includes(name)); return callback() },
      register(spec) { nativeRegs.push(spec); return () => {} },
    },
  }
  const ctx = {
    slots: { inject(name, callback) { assert.ok(['main', 'sidebar.panellist'].includes(name)); return callback() }, register() { return () => {} } },
    layout: {},
    inject(deps, callback) { assert.deepEqual(Array.from(deps), ['sidebarRight', 'sidebarRightTabs']); return callback(native) },
  }
  plugin.apply(ctx)

  const def = tabDefs.find((item) => item.kind === 'engine-teams')
  assert.ok(def, 'engine-teams tab type registered')
  assert.equal(def.id, 'dsh-engine-mode/teams')
  assert.ok(Array.isArray(def.patterns))
  assert.equal(def.canOpen('dsh-resource://engine-teams/team-01'), true)
  assert.equal(def.canOpen('dsh-resource://other/x'), false)
  assert.match(def.title('dsh-resource://engine-teams/team-01'), /team-01/)
  assert.ok(nativeRegs.some((spec) => spec.name === 'sidebar.right.pane.tab' && spec.key === 'dsh-engine-mode/teams'))
  assert.ok(nativeRegs.some((spec) => spec.name === 'conversation.session.header.actions'))
})

