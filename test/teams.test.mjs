import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  buildEdges,
  buildRoster,
  getTeam,
  isValidSessionId,
  isValidTeamId,
  listTeams,
  MEMBER_STATUSES,
  readMembers,
  resolveSessionCwd,
  teamDetail,
  teamSummary,
} from '../lib/teams.mjs'

function makeWorkspace() {
  const root = mkdtempSync(join(tmpdir(), 'engine-teams-'))
  const dir = join(root, '.dsh-engine-mode', 'teams')
  mkdirSync(dir, { recursive: true })
  return { root, dir }
}

function writeTeam(dir, team) {
  writeFileSync(join(dir, `${team.id}.json`), JSON.stringify(team), 'utf8')
}

const teamA = {
  schemaVersion: 1,
  id: 'bearing-01',
  title: '轴承座设计',
  status: 'active',
  members: ['cad', 'reviewer'],
  messages: [
    { id: 'm1', from: 'cad', to: 'reviewer', subject: '模型就绪', body: '请审查 model.step', at: '2026-01-01T00:00:00.000Z' },
    { id: 'm2', from: 'cad', to: '*', subject: '决策', body: '材料定为 QT500-7', at: '2026-01-01T00:01:00.000Z' },
  ],
  artifacts: [
    { name: 'model', path: 'C:/ws/model.step', from: 'cad', sha256: 'a'.repeat(64), at: '2026-01-01T00:00:30.000Z' },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:01:00.000Z',
}

const teamB = {
  schemaVersion: 1,
  id: 'paper-02',
  title: '论文-02',
  status: 'active',
  members: ['writer'],
  messages: [],
  artifacts: [],
  createdAt: '2026-01-02T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
}

test('listTeams returns summaries newest first and skips malformed files', async (t) => {
  const { root, dir } = makeWorkspace()
  t.after(() => rmSync(root, { recursive: true, force: true }))
  writeTeam(dir, teamA)
  writeTeam(dir, teamB)
  writeFileSync(join(dir, 'broken.json'), '{ not json', 'utf8')
  writeFileSync(join(dir, 'notes.txt'), 'ignored', 'utf8')
  writeFileSync(join(dir, 'badid.json'), JSON.stringify({ id: '../escape' }), 'utf8')

  const teams = await listTeams(root)
  assert.deepEqual(teams.map((item) => item.id), ['paper-02', 'bearing-01'])
  const bearing = teams.find((item) => item.id === 'bearing-01')
  assert.equal(bearing.messageCount, 2)
  assert.equal(bearing.artifactCount, 1)
  assert.deepEqual(bearing.members, ['cad', 'reviewer'])
})

test('listTeams returns [] when there is no teams directory', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'engine-teams-empty-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  assert.deepEqual(await listTeams(root), [])
})

test('getTeam returns full detail with broadcast flag and refs', async (t) => {
  const { root, dir } = makeWorkspace()
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const record = JSON.parse(JSON.stringify(teamA))
  record.messages[1].refs = ['memory:project-units']
  writeTeam(dir, record)

  const team = await getTeam(root, 'bearing-01')
  assert.equal(team.title, '轴承座设计')
  assert.equal(team.messages.length, 2)
  assert.equal(team.messages[0].broadcast, false)
  assert.equal(team.messages[1].broadcast, true)
  assert.deepEqual(team.messages[1].refs, ['memory:project-units'])
  assert.equal(team.artifacts[0].name, 'model')
  assert.equal(team.artifacts[0].from, 'cad')
})

test('getTeam returns null for unknown team and rejects invalid ids', async (t) => {
  const { root } = makeWorkspace()
  t.after(() => rmSync(root, { recursive: true, force: true }))
  assert.equal(await getTeam(root, 'missing-01'), null)
  await assert.rejects(() => getTeam(root, '../escape'), /invalid teamId/)
})

test('teamSummary / teamDetail normalize missing fields defensively', () => {
  const bare = { id: 'x-01' }
  assert.deepEqual(teamSummary(bare).members, [])
  assert.equal(teamSummary(bare).status, 'active')
  const detail = teamDetail({ id: 'x-01', messages: [{ from: 'a', to: '*' }] })
  assert.equal(detail.messages[0].broadcast, true)
  assert.deepEqual(detail.artifacts, [])
})

test('id validators accept real ids and reject traversal', () => {
  assert.equal(isValidTeamId('bearing-01'), true)
  assert.equal(isValidTeamId('论文-01'), true)
  assert.equal(isValidTeamId('../escape'), false)
  assert.equal(isValidSessionId('sess-abc_123'), true)
  assert.equal(isValidSessionId('bad id'), false)
  assert.equal(isValidSessionId(''), false)
})

test('resolveSessionCwd prefers the attached session cwd', async () => {
  const session = { header: { cwd: 'C:/attached' } }
  const ctx = {
    get(name) {
      if (name === 'sessions') return { get: (id) => (id === 's1' ? session : undefined) }
      if (name === 'workingDirectory') return { get: () => 'C:/committed' }
      return undefined
    },
  }
  assert.equal(await resolveSessionCwd(ctx, 's1'), 'C:/committed')
})

test('resolveSessionCwd falls back to the stored header then the client cwd', async () => {
  const session = { header: { cwd: 'C:/header' } }
  const ctxNoWd = { get: (name) => (name === 'sessions' ? { get: () => session } : undefined) }
  assert.equal(await resolveSessionCwd(ctxNoWd, 's1'), 'C:/header')
  // No session at all: use the client-supplied cwd.
  const emptyCtx = { get: () => undefined }
  assert.equal(await resolveSessionCwd(emptyCtx, 'unknown', 'C:/client'), 'C:/client')
  assert.equal(await resolveSessionCwd(emptyCtx, 'unknown'), undefined)
})

test('buildRoster derives waiting/active/idle/silent from activity windows', () => {
  const now = Date.parse('2026-01-01T00:10:00.000Z')
  const members = ['cad', 'reviewer', 'vet', 'idler']
  const messages = [
    { id: 'a', from: 'cad', to: 'reviewer', at: '2026-01-01T00:09:30.000Z' },
    { id: 'b', from: 'reviewer', to: 'cad', at: '2026-01-01T00:09:40.000Z' },
  ]
  const artifacts = [
    { name: 'model', from: 'cad', at: '2026-01-01T00:09:00.000Z' },
    { name: 'old', from: 'vet', at: '2026-01-01T00:05:00.000Z' },
  ]
  const roster = buildRoster('active', members, messages, artifacts, now)
  const byId = Object.fromEntries(roster.map((r) => [r.id, r]))
  assert.equal(byId.cad.status, 'waiting') // latest inbound (00:09:40) newer than its own outbound
  assert.equal(byId.reviewer.status, 'active') // replied 20s ago
  assert.equal(byId.vet.status, 'idle') // artifact only, 5 min ago
  assert.equal(byId.idler.status, 'silent') // never participated
  assert.equal(byId.cad.sent, 1)
  assert.equal(byId.cad.received, 1)
  assert.equal(byId.cad.artifactCount, 1)
})

test('buildRoster marks everyone done when the team is done, captain first', () => {
  const members = ['cad', 'reviewer']
  const roster = buildRoster('done', members, [{ from: 'captain', to: '*', at: '2026-01-01T00:00:00.000Z' }], [], Date.parse('2026-01-05T00:00:00.000Z'))
  assert.equal(roster[0].role, 'captain')
  assert.ok(roster.every((r) => r.status === 'done'))
  assert.deepEqual([...new Set(roster.map((r) => r.status))].sort(), ['done'])
})

test('MEMBER_STATUSES enumerates the status vocabulary', () => {
  assert.deepEqual([...MEMBER_STATUSES], ['active', 'waiting', 'idle', 'silent', 'done'])
})

test('buildEdges aggregates directed pairs and collapses broadcasts', () => {
  const edges = buildEdges([
    { from: 'cad', to: 'reviewer' },
    { from: 'cad', to: 'reviewer' },
    { from: 'reviewer', to: 'cad' },
    { from: 'cad', to: '*' },
  ])
  const byKey = Object.fromEntries(edges.map((e) => [`${e.from}>${e.to}`, e]))
  assert.equal(byKey['cad>reviewer'].count, 2)
  assert.equal(byKey['reviewer>cad'].count, 1)
  assert.equal(byKey['cad>__broadcast__'].count, 1)
  assert.equal(byKey['cad>__broadcast__'].broadcast, true)
})

test('getTeam includes derived roster and edges', async (t) => {
  const { root, dir } = makeWorkspace()
  t.after(() => rmSync(root, { recursive: true, force: true }))
  writeTeam(dir, teamA)
  const team = await getTeam(root, 'bearing-01', Date.parse('2026-01-01T00:02:00.000Z'))
  assert.ok(Array.isArray(team.roster))
  assert.ok(Array.isArray(team.edges))
  assert.ok(team.roster.some((r) => r.id === 'cad'))
  assert.ok(team.edges.length >= 1)
})

test('readMembers returns the workspace member pool with statuses', async (t) => {
  const { root } = makeWorkspace()
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const poolDir = join(root, '.dsh-engine-mode')
  mkdirSync(poolDir, { recursive: true })
  writeFileSync(join(poolDir, 'members.json'), JSON.stringify({
    schemaVersion: 1,
    members: [
      { name: 'cad', role: '建模', status: 'active', lastTaskId: 't1' },
      { name: 'reserve', status: 'standby' },
      { name: 'gone', status: 'released' },
    ],
  }), 'utf8')
  const members = await readMembers(root)
  assert.equal(members.length, 3)
  const byName = Object.fromEntries(members.map((m) => [m.name, m]))
  assert.equal(byName.cad.role, '建模')
  assert.equal(byName.cad.status, 'active')
  assert.equal(byName.reserve.status, 'standby')
  assert.equal(byName.gone.status, 'released')
  // No pool file → empty list.
  const emptyRoot = mkdtempSync(join(tmpdir(), 'engine-members-empty-'))
  t.after(() => rmSync(emptyRoot, { recursive: true, force: true }))
  assert.deepEqual(await readMembers(emptyRoot), [])
})

