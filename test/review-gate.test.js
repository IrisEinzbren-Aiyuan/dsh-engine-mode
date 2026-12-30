// Tests for the Node review gate (port of the former Python review_gate).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'skills', 'engineering-review', 'scripts', 'review_gate.js')

function setup() {
  const base = mkdtempSync(join(tmpdir(), 'review-gate-'))
  const root = join(base, 'review')
  const spec = join(base, 'spec.md'); writeFileSync(spec, '交付一份报告，并核对引用。', 'utf8')
  const artifact = join(base, 'paper.txt'); writeFileSync(artifact, '第一版', 'utf8')
  return { base, root, spec, artifact }
}

function run(root, ...args) {
  const r = spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], { encoding: 'utf8' })
  const text = (r.stdout || '').trim()
  let data = {}
  if (text) { try { data = JSON.parse(text) } catch { data = { raw: text } } }
  return { code: r.status, data }
}

test('review loop and hash gate', (t) => {
  const { base, root, spec, artifact } = setup()
  t.after(() => rmSync(base, { recursive: true, force: true }))
  let r = run(root, 'enable', '--task', 'task-01', '--spec', spec, '--roles', 'task-compliance,academic')
  assert.equal(r.code, 0); assert.equal(r.data.status, 'pending')
  assert.equal(run(root, 'submit', '--task', 'task-01', '--artifact', artifact).code, 0)
  assert.equal(run(root, 'result', '--task', 'task-01', '--verdict', 'fail').code, 0)
  assert.equal(run(root, 'check', '--task', 'task-01', '--artifact', artifact).code, 1)
  writeFileSync(artifact, '第二版', 'utf8')
  assert.equal(run(root, 'submit', '--task', 'task-01', '--artifact', artifact).code, 0)
  assert.equal(run(root, 'result', '--task', 'task-01', '--verdict', 'pass').code, 0)
  r = run(root, 'check', '--task', 'task-01', '--artifact', artifact)
  assert.equal(r.code, 0); assert.equal(r.data.round, 2)
  writeFileSync(artifact, '批准后改动', 'utf8')
  assert.equal(run(root, 'check', '--task', 'task-01', '--artifact', artifact).code, 1)
})

test('tasks are independent and disable preserves history', (t) => {
  const { base, root, spec, artifact } = setup()
  t.after(() => rmSync(base, { recursive: true, force: true }))
  run(root, 'enable', '--task', 'task-01', '--spec', spec)
  let r = run(root, 'status', '--task', 'other-task')
  assert.equal(r.code, 0); assert.equal(r.data.enabled, false)
  assert.equal(run(root, 'disable', '--task', 'task-01').code, 0)
  r = run(root, 'status', '--task', 'task-01')
  assert.equal(r.data.status, 'disabled')
  assert.ok((r.data.events || []).some((e) => e.event === 'enabled'))
  assert.equal(run(root, 'check', '--task', 'task-01', '--artifact', artifact).code, 1)
})

test('changed specification invalidates review', (t) => {
  const { base, root, spec, artifact } = setup()
  t.after(() => rmSync(base, { recursive: true, force: true }))
  run(root, 'enable', '--task', 'task-01', '--spec', spec)
  writeFileSync(spec, '任务书发生变化', 'utf8')
  const r = run(root, 'submit', '--task', 'task-01', '--artifact', artifact)
  assert.equal(r.code, 2); assert.match(r.data.error, /changed/)
})

test('unicode task id', (t) => {
  const { base, root, spec } = setup()
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const r = run(root, 'enable', '--task', '论文-01', '--spec', spec)
  assert.equal(r.code, 0); assert.equal(r.data.task, '论文-01')
})

test('invalid task id is a controlled error', (t) => {
  const { base, root, spec } = setup()
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const r = run(root, 'enable', '--task', '../escape', '--spec', spec)
  assert.equal(r.code, 2); assert.match(r.data.error, /Task ID/)
})

test('review strictness levels enforce roles and rounds', (t) => {
  const { base, root, spec, artifact } = setup()
  t.after(() => rmSync(base, { recursive: true, force: true }))
  let r = run(root, 'enable', '--task', 'strict4', '--spec', spec, '--roles', 'a,b', '--strictness', '4')
  assert.equal(r.code, 2); assert.match(r.data.error, /at least 3 reviewer roles/)
  r = run(root, 'enable', '--task', 'strict4', '--spec', spec, '--roles', 'a,b,c', '--strictness', '4')
  assert.equal(r.code, 0); assert.equal(r.data.strictness, 4)
  assert.equal(run(root, 'submit', '--task', 'strict4', '--artifact', artifact).code, 0)
  r = run(root, 'result', '--task', 'strict4', '--verdict', 'pass')
  assert.equal(r.code, 2); assert.match(r.data.error, /at least 3 review rounds/)
})

test('strictness 3 requires an independent report per role', (t) => {
  const { base, root, spec, artifact } = setup()
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const repA = join(base, 'repA.md'); writeFileSync(repA, 'role A report', 'utf8')
  const repB = join(base, 'repB.md'); writeFileSync(repB, 'role B report', 'utf8')
  assert.equal(run(root, 'enable', '--task', 's3', '--spec', spec, '--roles', 'a,b', '--strictness', '3').code, 0)
  assert.equal(run(root, 'submit', '--task', 's3', '--artifact', artifact).code, 0)
  assert.equal(run(root, 'result', '--task', 's3', '--verdict', 'fail').code, 0)
  assert.equal(run(root, 'submit', '--task', 's3', '--artifact', artifact).code, 0)
  let r = run(root, 'result', '--task', 's3', '--verdict', 'pass', '--review', 'a=' + repA)
  assert.equal(r.code, 2); assert.match(r.data.error, /independent report per role; missing: b/)
  r = run(root, 'result', '--task', 's3', '--verdict', 'pass', '--review', 'a=' + repA, '--review', 'b=' + repA)
  assert.equal(r.code, 2); assert.match(r.data.error, /distinct report/)
  r = run(root, 'result', '--task', 's3', '--verdict', 'pass', '--review', 'a=' + repA, '--review', 'b=' + repB)
  assert.equal(r.code, 0)
  assert.equal(run(root, 'check', '--task', 's3', '--artifact', artifact).code, 0)
})
