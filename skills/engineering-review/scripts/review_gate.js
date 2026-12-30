#!/usr/bin/env node
// Per-task review state and hash-based delivery gate (Node ESM, no external deps).
// Port of the former review_gate.py so the plugin's own logic is a single language.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync, renameSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { cwd } from 'node:process'

const SCHEMA_VERSION = 1
const TASK_RE = /^[\p{L}\p{N}_][\p{L}\p{N}_.-]{0,63}$/u

// Review strictness levels (1-4): higher levels require more reviewer roles and more
// review rounds before a candidate can be approved.
const REVIEW_STRICTNESS = {
  1: { label: '宽松', minRoles: 1, minRounds: 1, independent: false },
  2: { label: '标准', minRoles: 1, minRounds: 1, independent: false },
  3: { label: '严格', minRoles: 2, minRounds: 2, independent: true },
  4: { label: '极严', minRoles: 3, minRounds: 3, independent: true },
}

export function normalizeStrictness(value) {
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) ? Math.min(4, Math.max(1, n)) : 2
}

export function strictnessProfile(value) {
  return REVIEW_STRICTNESS[normalizeStrictness(value)]
}

class ReviewError extends Error {}

function timestamp() { return new Date().toISOString() }

function sha256(file) {
  if (!existsSync(file) || !statSync(file).isFile()) throw new ReviewError(`File not found: ${file}`)
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

function fileRecord(pathText) {
  const path = resolve(pathText)
  return { path, sha256: sha256(path), size: statSync(path).size }
}

function validateTask(task) {
  if (typeof task !== 'string' || !TASK_RE.test(task)) {
    throw new ReviewError("Task ID must be 1-64 letters, digits, '_', '.', or '-', without path separators")
  }
  return task
}

function statePath(root, task) { return join(root, `${validateTask(task)}.json`) }

function loadState(root, task) {
  const path = statePath(root, task)
  if (!existsSync(path)) throw new ReviewError(`Review is not enabled for task: ${task}`)
  const state = JSON.parse(readFileSync(path, 'utf8'))
  if (state.schemaVersion !== SCHEMA_VERSION) throw new ReviewError(`Unsupported review state schema in ${path}`)
  return state
}

function saveState(root, state) {
  mkdirSync(root, { recursive: true })
  const path = statePath(root, state.task)
  const temporary = `${path}.${process.pid}.tmp`
  writeFileSync(temporary, JSON.stringify(state, null, 2) + '\n', 'utf8')
  renameSync(temporary, path)
}

function addEvent(state, event, details = {}) {
  if (!Array.isArray(state.events)) state.events = []
  state.events.push({ event, at: timestamp(), ...details })
  state.updatedAt = timestamp()
}

function requireActive(root, task) {
  const state = loadState(root, task)
  if (!state.enabled) throw new ReviewError(`Review is disabled for task: ${task}`)
  const currentSpec = fileRecord(state.spec.path)
  if (currentSpec.sha256 !== state.spec.sha256) throw new ReviewError('Task specification changed; re-enable review with the new specification')
  return state
}

function artifactHashes(paths) {
  const records = paths.map(fileRecord)
  const unique = new Set(records.map((item) => item.path))
  if (unique.size !== records.length) throw new ReviewError('Duplicate artifact paths are not allowed')
  return records
}

function commandEnable(args) {
  const spec = fileRecord(args.spec)
  const strictness = normalizeStrictness(args.strictness)
  const profile = strictnessProfile(strictness)
  const roles = String(args.roles ?? 'task-compliance').split(',').map((item) => item.trim()).filter(Boolean)
  if (!roles.length) throw new ReviewError('At least one reviewer role is required')
  if (roles.length < profile.minRoles) throw new ReviewError(`strictness "${profile.label}" requires at least ${profile.minRoles} reviewer roles`)
  let events = []
  let rounds = 0
  try {
    const previous = loadState(args.root, args.task)
    events = previous.events ?? []
    rounds = previous.rounds ?? 0
  } catch (error) {
    if (!(error instanceof ReviewError)) throw error
  }
  const state = {
    schemaVersion: SCHEMA_VERSION,
    task: validateTask(args.task),
    enabled: true,
    status: 'pending',
    spec,
    roles,
    strictness,
    rounds,
    candidate: null,
    approved: null,
    createdAt: timestamp(),
    events,
  }
  addEvent(state, 'enabled', { specSha256: spec.sha256, roles, strictness })
  saveState(args.root, state)
  return state
}

function commandStatus(args) {
  const path = statePath(args.root, args.task)
  if (!existsSync(path)) return { task: validateTask(args.task), enabled: false, status: 'disabled' }
  return loadState(args.root, args.task)
}

function commandDisable(args) {
  const state = loadState(args.root, args.task)
  state.enabled = false
  state.status = 'disabled'
  state.approved = null
  addEvent(state, 'disabled')
  saveState(args.root, state)
  return state
}

function commandSubmit(args) {
  const state = requireActive(args.root, args.task)
  const artifacts = artifactHashes(args.artifact)
  state.rounds += 1
  state.candidate = { round: state.rounds, submittedAt: timestamp(), artifacts }
  state.approved = null
  state.status = 'in_review'
  addEvent(state, 'submitted', { round: state.rounds, artifacts })
  saveState(args.root, state)
  return state
}

function parseRoleReports(pairs) {
  const out = {}
  for (const raw of Array.isArray(pairs) ? pairs : []) {
    const text = String(raw)
    const eq = text.indexOf('=')
    if (eq <= 0) throw new ReviewError('--review must be <role>=<reportPath>')
    const role = text.slice(0, eq).trim()
    const reportPath = text.slice(eq + 1).trim()
    if (!role || !reportPath) throw new ReviewError('--review must be <role>=<reportPath>')
    if (out[role]) throw new ReviewError('duplicate review role: ' + role)
    out[role] = fileRecord(reportPath)
  }
  return out
}

function commandResult(args) {
  const state = requireActive(args.root, args.task)
  const candidate = state.candidate
  if (!candidate) throw new ReviewError('No candidate has been submitted')
  const report = args.report ? fileRecord(args.report) : null
  const reviews = parseRoleReports(args.review)
  for (const role of Object.keys(reviews)) {
    if (!state.roles.includes(role)) throw new ReviewError('review role not in task roles: ' + role)
  }
  const hashes = Object.values(reviews).map((r) => r.sha256)
  if (new Set(hashes).size !== hashes.length) throw new ReviewError('each role must reference a distinct report file')
  if (args.verdict === 'pass') {
    const profile = strictnessProfile(state.strictness)
    if (state.rounds < profile.minRounds) throw new ReviewError(`strictness "${profile.label}" requires at least ${profile.minRounds} review rounds before approval (current ${state.rounds})`)
    if (profile.independent) {
      const missing = state.roles.filter((role) => !reviews[role])
      if (missing.length) throw new ReviewError(`strictness "${profile.label}" requires an independent report per role; missing: ${missing.join(', ')}`)
    }
    state.approved = JSON.parse(JSON.stringify(candidate))
    state.approved.reviews = reviews
    state.status = 'approved'
  } else {
    state.approved = null
    state.status = 'needs_revision'
  }
  addEvent(state, 'reviewed', { round: candidate.round, verdict: args.verdict, report, roles: Object.keys(reviews) })
  saveState(args.root, state)
  return state
}

function commandCheck(args) {
  const state = requireActive(args.root, args.task)
  const approved = state.approved
  if (state.status !== 'approved' || !approved) throw new ReviewError('Current candidate is not approved')
  const actual = artifactHashes(args.artifact)
  const expectedByPath = Object.fromEntries(approved.artifacts.map((item) => [item.path, item]))
  const actualByPath = Object.fromEntries(actual.map((item) => [item.path, item]))
  const expectedPaths = Object.keys(expectedByPath).sort()
  const actualPaths = Object.keys(actualByPath).sort()
  if (expectedPaths.join('\0') !== actualPaths.join('\0')) throw new ReviewError('Checked artifact paths differ from the approved candidate')
  const changed = expectedPaths.filter((path) => expectedByPath[path].sha256 !== actualByPath[path].sha256)
  if (changed.length) throw new ReviewError(`Approved artifact hash mismatch: ${changed.join(', ')}`)
  return { task: state.task, status: 'approved', round: approved.round, artifacts: actual, verdict: 'pass' }
}

function takeOption(argv, name, { repeat = false, required = false, defaultValue } = {}) {
  const out = []
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === name) { out.push(argv[i + 1]); i += 1 }
  }
  if (repeat) return out
  const value = out.length ? out[out.length - 1] : defaultValue
  if (required && value === undefined) throw new ReviewError(`Missing required option ${name}`)
  return value
}

function parseCli(argv) {
  if (argv.length === 0) throw new ReviewError('A command is required')
  // global --root may appear before or after the command
  const root = takeOption(argv, '--root', { defaultValue: join(cwd(), '.dsh-engine-mode', 'review') })
  const commands = ['enable', 'status', 'disable', 'submit', 'result', 'check']
  const command = commands.find((c) => argv.includes(c))
  if (!command) throw new ReviewError('A command is required')
  const args = { root: resolve(root), command }
  args.task = takeOption(argv, '--task', { required: true })
  if (command === 'enable') {
    args.spec = takeOption(argv, '--spec', { required: true })
    args.roles = takeOption(argv, '--roles', { defaultValue: 'task-compliance' })
    args.strictness = takeOption(argv, '--strictness', { defaultValue: process.env.DSH_REVIEW_STRICTNESS || '2' })
  } else if (command === 'submit' || command === 'check') {
    args.artifact = takeOption(argv, '--artifact', { repeat: true })
    if (!args.artifact.length) throw new ReviewError('Missing required option --artifact')
  } else if (command === 'result') {
    args.verdict = takeOption(argv, '--verdict', { required: true })
    if (args.verdict !== 'pass' && args.verdict !== 'fail') throw new ReviewError('--verdict must be pass or fail')
    args.report = takeOption(argv, '--report')
    args.review = takeOption(argv, '--review', { repeat: true })
  }
  return args
}

function dispatch(args) {
  switch (args.command) {
    case 'enable': return commandEnable(args)
    case 'status': return commandStatus(args)
    case 'disable': return commandDisable(args)
    case 'submit': return commandSubmit(args)
    case 'result': return commandResult(args)
    case 'check': return commandCheck(args)
    default: throw new ReviewError(`Unknown command: ${args.command}`)
  }
}

export function main(argv = process.argv.slice(2)) {
  let command = 'unknown'
  let task
  try {
    const args = parseCli(argv)
    command = args.command
    task = args.task
    validateTask(args.task)
    const result = dispatch(args)
    console.log(JSON.stringify(result, null, 2))
    return 0
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.log(JSON.stringify({ task, verdict: 'fail', error: message }))
    return command === 'check' ? 1 : 2
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('review_gate.js')) {
  process.exit(main())
}
