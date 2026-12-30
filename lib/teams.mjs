import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

// Team records are written by the native engine_team_* tools to
// <workspace>/.dsh-engine-mode/teams/<teamId>.json. This module only reads them
// for the sidebar visualization; it never mutates the team store.

const TEAM_ID = /^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,63}$/u
const SESSION_ID = /^[A-Za-z0-9_.:-]{1,200}$/
const MAX_MESSAGES = 500
const MAX_ARTIFACTS = 200
const MAX_BODY = 6000

export function isValidTeamId(value) {
  return typeof value === 'string' && TEAM_ID.test(value)
}

export function isValidSessionId(value) {
  return typeof value === 'string' && SESSION_ID.test(value)
}

async function readJson(path, fallback = null) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return fallback
    return fallback
  }
}

function teamsDir(root) {
  return join(root, '.dsh-engine-mode', 'teams')
}

function toText(value, max) {
  const text = value === undefined || value === null ? '' : String(value)
  return typeof max === 'number' && text.length > max ? text.slice(0, max) : text
}

function stringList(value) {
  return Array.isArray(value) ? value.map((item) => String(item)) : []
}

/** Compact team row for the sidebar list. */
export function teamSummary(team) {
  return {
    id: team.id,
    title: toText(team.title),
    status: toText(team.status) || 'active',
    members: stringList(team.members),
    messageCount: Array.isArray(team.messages) ? team.messages.length : 0,
    artifactCount: Array.isArray(team.artifacts) ? team.artifacts.length : 0,
    createdAt: team.createdAt || null,
    updatedAt: team.updatedAt || null,
  }
}

/** Full team record shaped for the visualization panel. */
export function teamDetail(team) {
  return {
    id: team.id,
    title: toText(team.title),
    status: toText(team.status) || 'active',
    members: stringList(team.members),
    createdAt: team.createdAt || null,
    updatedAt: team.updatedAt || null,
    messages: (Array.isArray(team.messages) ? team.messages : []).slice(-MAX_MESSAGES).map((message) => ({
      id: toText(message.id),
      from: toText(message.from),
      to: toText(message.to),
      broadcast: message.to === '*',
      subject: toText(message.subject),
      body: toText(message.body, MAX_BODY),
      at: message.at || null,
      refs: stringList(message.refs),
    })),
    artifacts: (Array.isArray(team.artifacts) ? team.artifacts : []).slice(-MAX_ARTIFACTS).map((artifact) => ({
      name: toText(artifact.name),
      from: toText(artifact.from),
      path: artifact.path === undefined ? null : String(artifact.path),
      sha256: toText(artifact.sha256),
      at: artifact.at || null,
      refs: stringList(artifact.refs),
    })),
  }
}

/** Read every well-formed team file under the workspace, newest first. */
export async function listTeams(root) {
  let names
  try {
    names = await readdir(teamsDir(root))
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
  const teams = []
  for (const name of names) {
    if (!name.endsWith('.json')) continue
    const record = await readJson(join(teamsDir(root), name), null)
    if (!record || !isValidTeamId(record.id)) continue
    teams.push(teamSummary(record))
  }
  teams.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
  return teams
}

/** Read the workspace squad member pool (members.json) for the visualization. */
export async function readMembers(root) {
  const data = await readJson(join(root, '.dsh-engine-mode', 'members.json'), null)
  if (!data || !Array.isArray(data.members)) return []
  return data.members
    .filter((m) => m && typeof m.name === 'string')
    .map((m) => ({
      name: m.name,
      role: toText(m.role),
      description: toText(m.description),
      status: toText(m.status) || 'standby',
      lastTaskId: m.lastTaskId || null,
      createdAt: m.createdAt || null,
      updatedAt: m.updatedAt || null,
    }))
}

/**
 * Read one full team record and derive the live view (roster status + graph
 * edges), or null when it is missing or invalid. `nowMs` is injectable for
 * deterministic tests; production reads pass the current time each poll.
 */
export async function getTeam(root, teamId, nowMs = Date.now()) {
  if (!isValidTeamId(teamId)) throw new Error('invalid teamId')
  const record = await readJson(join(teamsDir(root), `${teamId}.json`), null)
  if (!record || !isValidTeamId(record.id)) return null
  const detail = teamDetail(record)
  return {
    ...detail,
    roster: buildRoster(detail.status, detail.members, detail.messages, detail.artifacts, nowMs),
    edges: buildEdges(detail.messages),
  }
}

// Member liveness thresholds (ms). "active" = activity within 90s,
// "waiting" = latest activity is an unaddressed inbound message within 10 min.
const ACTIVE_MS = 90 * 1000
const WAITING_MS = 10 * 60 * 1000
const DONE_STATES = new Set(['done', 'complete', 'completed', 'closed', 'archived', 'finished', 'ended'])
export const MEMBER_STATUSES = Object.freeze(['active', 'waiting', 'idle', 'silent', 'done'])

function toMs(value) {
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? null : parsed
}

function maxMs(values) {
  let max = null
  for (const value of values) if (value !== null && (max === null || value > max)) max = value
  return max
}

/**
 * Derive each participant's live status and activity counts from the team's
 * messages and artifacts. Members keep their declared order (captain first);
 * a protagonist that only appears in messages (e.g. captain) is appended.
 */
export function buildRoster(status, members, messages, artifacts, nowMs = Date.now()) {
  const done = DONE_STATES.has(String(status || '').toLowerCase())
  const memberList = Array.isArray(members) ? members.map(String) : []
  const msgs = Array.isArray(messages) ? messages : []
  const arts = Array.isArray(artifacts) ? artifacts : []
  const order = []
  const seen = new Set()
  for (const id of memberList) if (id && !seen.has(id)) { seen.add(id); order.push(id) }
  for (const message of msgs) {
    for (const participant of [message.from, message.to]) {
      if (participant && participant !== '*' && !seen.has(participant)) { seen.add(participant); order.push(participant) }
    }
  }
  const roster = order.map((id) => {
    const sentMessages = msgs.filter((m) => m.from === id)
    const receivedMessages = msgs.filter((m) => m.to === id || (m.to === '*' && m.from !== id))
    const ownArtifacts = arts.filter((a) => a.from === id)
    const lastSent = maxMs(sentMessages.map((m) => toMs(m.at)))
    const lastArtifact = maxMs(ownArtifacts.map((a) => toMs(a.at)))
    const lastReceived = maxMs(receivedMessages.map((m) => toMs(m.at)))
    const lastOwn = maxMs([lastSent, lastArtifact])
    const lastActive = maxMs([lastSent, lastReceived, lastArtifact])
    let memberStatus
    if (done) memberStatus = 'done'
    else if (lastReceived !== null && (lastOwn === null || lastReceived > lastOwn) && nowMs - lastReceived >= 0 && nowMs - lastReceived <= WAITING_MS) memberStatus = 'waiting'
    else if (lastActive !== null && nowMs - lastActive >= 0 && nowMs - lastActive <= ACTIVE_MS) memberStatus = 'active'
    else if (sentMessages.length === 0 && ownArtifacts.length === 0 && receivedMessages.length === 0) memberStatus = 'silent'
    else memberStatus = 'idle'
    return {
      id,
      role: id === 'captain' ? 'captain' : 'member',
      status: memberStatus,
      sent: sentMessages.length,
      received: receivedMessages.length,
      artifactCount: ownArtifacts.length,
      lastActiveAt: lastActive !== null ? new Date(lastActive).toISOString() : null,
    }
  })
  roster.sort((a, b) => (a.role === 'captain' ? -1 : 0) - (b.role === 'captain' ? -1 : 0))
  return roster
}

/** Aggregate directed communication edges; broadcasts collapse onto a hub. */
export function buildEdges(messages) {
  const list = Array.isArray(messages) ? messages : []
  const map = new Map()
  for (const message of list) {
    const from = message.from || '?'
    const to = message.to === '*' ? '__broadcast__' : (message.to || '?')
    const key = `${from}\u0000${to}`
    const existing = map.get(key)
    if (existing) existing.count += 1
    else map.set(key, { from, to, count: 1, broadcast: to === '__broadcast__' })
  }
  return [...map.values()]
}


/**
 * Resolve the absolute workspace directory for a session id, mirroring how the
 * DSH host answers. Falls back through attached session cwd, the immutable
 * stored header, then a client-supplied cwd. Returns undefined when it cannot
 * be resolved; callers reject the request rather than guessing.
 */
export async function resolveSessionCwd(ctx, sessionId, clientCwd) {
  const get = (name) => {
    try { return ctx?.get?.(name) } catch { return undefined }
  }
  const sessions = (() => {
    const viaGet = get('sessions')
    if (viaGet && typeof viaGet.get === 'function') return viaGet
    if (ctx?.sessions && typeof ctx.sessions.get === 'function') return ctx.sessions
    return undefined
  })()
  const session = sessions?.get?.(sessionId)
  if (session) {
    let cwd
    try { cwd = get('workingDirectory')?.get?.(session) } catch { cwd = undefined }
    if (typeof cwd !== 'string' || !cwd.trim()) cwd = session?.header?.cwd
    if (typeof cwd === 'string' && cwd.trim()) return cwd
  }
  const persistence = get('sessionPersistence')
  if (persistence?.stat) {
    try {
      const snapshot = await persistence.stat(sessionId)
      const cwd = snapshot?.header?.cwd
      if (typeof cwd === 'string' && cwd.trim()) return cwd
    } catch { /* fall through */ }
  }
  const defaultDirectory = get('workingDirectory')?.defaultDirectory
  if (typeof defaultDirectory === 'string' && defaultDirectory.trim()) return defaultDirectory
  if (typeof clientCwd === 'string' && clientCwd.trim()) return clientCwd
  return undefined
}
