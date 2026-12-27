// Native CAE adapter — a TCP client to a first-party bridge script that runs inside the local
// Abaqus Python kernel (lib/abaqus/abaqus_bridge.py). No third-party packages.
import { connect } from 'node:net'
import { makeRegister } from './shared.mjs'

export function resolveCaeOptions(deps = {}) {
  const env = process.env
  return {
    host: deps.host || env.CAE_HOST || '127.0.0.1',
    port: Number(deps.port || env.CAE_PORT || 48152),
    timeoutMs: Number(deps.timeoutMs || env.CAE_TIMEOUT_MS || 15000),
  }
}

export function encodeRequest(obj) {
  return JSON.stringify(obj) + '\n'
}

export function decodeResponse(text) {
  const trimmed = String(text || '').trim()
  if (!trimmed) throw new Error('empty bridge response')
  return JSON.parse(trimmed.split(/\r?\n/)[0])
}

export function makeTcpRequest({ host, port, timeoutMs }) {
  return (payload) => new Promise((resolve, reject) => {
    const socket = connect({ host, port })
    let buffer = ''
    let settled = false
    let timer = null
    const finish = (fn, value) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      try { socket.destroy() } catch { /* ignore */ }
      fn(value)
    }
    timer = setTimeout(() => finish(reject, new Error('CAE bridge timeout after ' + timeoutMs + 'ms')), timeoutMs)
    socket.setEncoding('utf8')
    socket.on('connect', () => socket.write(encodeRequest(payload)))
    socket.on('data', (chunk) => {
      buffer += chunk
      if (buffer.includes('\n')) {
        try { finish(resolve, decodeResponse(buffer)) } catch (error) { finish(reject, error) }
      }
    })
    socket.on('error', (error) => finish(reject, error))
    socket.on('close', () => finish(reject, new Error('CAE bridge closed before responding')))
  })
}

export function applyCae(ctx, defineTool, deps = {}) {
  const register = makeRegister(ctx, defineTool)
  const opts = resolveCaeOptions(deps)
  const rawRequest = deps.request || makeTcpRequest(opts)
  let counter = 0

  async function call(cmd, args = {}) {
    const request = { id: ++counter, cmd, args }
    try {
      const response = await rawRequest(request)
      return response && typeof response === 'object' ? { cmd, ...response } : { ok: true, cmd, result: response }
    } catch (error) {
      return { ok: false, cmd, blocked: true, host: opts.host, port: opts.port, error: String(error && error.message ? error.message : error) }
    }
  }

  register('cae_ping', 'Ping the local Abaqus bridge (native TCP).', {}, async () => call('ping'))
  register('cae_model_info', 'List Abaqus models and parts via the bridge.', {}, async () => call('model_info'))

  register('cae_run', 'Run Python inside the Abaqus kernel via the bridge. Requires approve=true.', {
    code: { type: 'string', required: true },
    approve: { type: 'boolean' },
  }, async (args) => {
    if (args.approve !== true) throw new Error('cae_run requires approve=true (runs Abaqus Python)')
    return call('run_python', { code: String(args.code) })
  })

  register('cae_submit', 'Submit an Abaqus job via the bridge. Requires approve=true.', {
    script: { type: 'string', required: true },
    job: { type: 'string' },
    approve: { type: 'boolean' },
  }, async (args) => {
    if (args.approve !== true) throw new Error('cae_submit requires approve=true (submits a job)')
    const payload = { script: String(args.script) }
    if (args.job) payload.job = String(args.job)
    return call('submit_job', payload)
  })

  register('cae_status', 'Query an Abaqus job status via the bridge.', { job: { type: 'string', required: true } }, async (args) => call('job_status', { job: String(args.job) }))
  register('cae_odb', 'Summarize an ODB (steps and frame counts) via the bridge.', { job: { type: 'string', required: true } }, async (args) => call('odb_summary', { job: String(args.job) }))
}
