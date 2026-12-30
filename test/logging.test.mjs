import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createLogger, getLogger, normalizeLevel, setLogger } from '../lib/logger.mjs'
import { isDuplicateToolError, isToolNameTaken, skipDuplicateOrThrow } from '../lib/tool-registry.mjs'
import {
  EXTERNAL_TOOL_NAMES,
  dshToolsCandidates,
  environmentFilePath,
  probeHostRuntime,
  readEnvCache,
  writeEnvCache,
} from '../lib/environment.mjs'
import { normalizeConfig } from '../lib/customization.mjs'

const tmp = () => mkdtemp(join(tmpdir(), 'engine-logging-'))

test('logger writes leveled lines and filters below the level', async (t) => {
  const dir = await tmp()
  t.after(() => rm(dir, { recursive: true, force: true }))
  const log = createLogger({ dataRoot: dir, enabled: true, level: 'info', console: false })
  log.debug('t', 'hidden-debug')
  log.info('t', 'hello-info', { a: 1 })
  const text = await readFile(log.file, 'utf8')
  assert.ok(text.includes('hello-info'))
  assert.ok(!text.includes('hidden-debug'))
  log.setLevel('debug')
  log.debug('t', 'now-shown')
  assert.ok((await readFile(log.file, 'utf8')).includes('now-shown'))
})

test('logger rotates by size and keeps numbered files', async (t) => {
  const dir = await tmp()
  t.after(() => rm(dir, { recursive: true, force: true }))
  const log = createLogger({ dataRoot: dir, enabled: true, level: 'info', maxBytes: 60, keep: 2 })
  for (let i = 0; i < 20; i++) log.info('t', 'line-' + i + '-padding-padding-padding')
  assert.ok(existsSync(log.file))
  assert.ok(existsSync(log.file + '.1'))
})

test('logger never throws on unwritable target', () => {
  const log = createLogger({ dir: 'Z:\\definitely\\missing\\' + Date.now() + '\\x', enabled: true })
  assert.doesNotThrow(() => log.info('t', 'still-safe'))
})

test('normalizeLevel clamps to known levels', () => {
  assert.equal(normalizeLevel('WARN'), 'warn')
  assert.equal(normalizeLevel('nonsense'), 'info')
  assert.equal(normalizeLevel('nonsense', 'error'), 'error')
})

test('tool-registry skips a name already registered by another plugin', () => {
  const reg = []
  const ctx = { tools: { names: () => ['office_edit', 'engine_team_create'], register: (spec) => reg.push(spec.name) } }
  assert.equal(isToolNameTaken(ctx, 'office_edit'), true)
  assert.equal(isToolNameTaken(ctx, 'cad_run'), false)
  assert.equal(skipDuplicateOrThrow(ctx, 'office_edit', () => ctx.tools.register({ name: 'office_edit' })), false)
  assert.deepEqual(reg, [])
  assert.equal(skipDuplicateOrThrow(ctx, 'cad_run', () => ctx.tools.register({ name: 'cad_run' })), true)
  assert.deepEqual(reg, ['cad_run'])
})

test('tool-registry tolerates a mock ctx (no names) and duplicate register errors', () => {
  const reg = []
  const ctx = {
    tools: {
      register: (spec) => {
        if (spec.name === 'dup') throw new Error('tool "dup" is already registered in this scope')
        reg.push(spec.name)
      },
    },
  }
  assert.equal(isToolNameTaken(ctx, 'anything'), false)
  assert.equal(skipDuplicateOrThrow(ctx, 'ok', () => ctx.tools.register({ name: 'ok' })), true)
  assert.equal(skipDuplicateOrThrow(ctx, 'dup', () => ctx.tools.register({ name: 'dup' })), false)
  assert.deepEqual(reg, ['ok'])
  assert.equal(isDuplicateToolError(new Error('tool "x" is already registered')), true)
  assert.equal(isDuplicateToolError(new Error('boom')), false)
})

test('environment probe builds asar candidates, cache round-trips', async (t) => {
  const urls = dshToolsCandidates()
  assert.ok(urls.length > 0)
  for (const url of urls) {
    assert.ok(url.includes('app.asar'))
    assert.ok(url.includes('@deepseek-ai/dsh-tools'))
  }
  const host = probeHostRuntime()
  assert.ok(Array.isArray(host.resourcesDirs))
  assert.ok('appAsar' in host && 'dshTools' in host)
  assert.ok(EXTERNAL_TOOL_NAMES.includes('python'))

  const dir = await tmp()
  t.after(() => rm(dir, { recursive: true, force: true }))
  const snapshot = { schemaVersion: 1, probedAt: 'x', host: {}, external: { node: '/x/node' } }
  const file = writeEnvCache(dir, snapshot)
  assert.equal(file, environmentFilePath(dir))
  assert.deepEqual(readEnvCache(dir), snapshot)
})

test('config normalizes logging fields', () => {
  const defaults = normalizeConfig(null)
  assert.equal(defaults.logEnabled, true)
  assert.equal(defaults.logLevel, 'info')
  assert.equal(defaults.logConsole, false)
  const custom = normalizeConfig({ logEnabled: false, logLevel: 'WARN', logConsole: true })
  assert.equal(custom.logEnabled, false)
  assert.equal(custom.logLevel, 'warn')
  assert.equal(custom.logConsole, true)
  assert.equal(normalizeConfig({ logLevel: 'nonsense' }).logLevel, 'info')
})

test('setLogger/getLogger swaps the shared logger', async (t) => {
  const dir = await tmp()
  t.after(() => rm(dir, { recursive: true, force: true }))
  const previous = getLogger()
  const log = createLogger({ dataRoot: dir, level: 'info' })
  assert.equal(setLogger(log), log)
  getLogger().info('t', 'shared-singleton')
  assert.ok((await readFile(log.file, 'utf8')).includes('shared-singleton'))
  setLogger(previous)
})
