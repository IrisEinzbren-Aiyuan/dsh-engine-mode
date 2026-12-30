// Native CAD adapter — drives locally installed AutoCAD / SolidWorks through Windows COM via
// PowerShell. No third-party packages. Requires Windows + the CAD application installed.
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { makeRegister, safeResolve } from './shared.mjs'

export const CAD_APPS = ['autocad', 'solidworks']

export const CAD_OPS = {
  autocad: ['open', 'entity_count', 'save_as'],
  solidworks: ['open', 'mass_properties', 'save_as'],
}

const HELP = [
  'native CAD tools (Windows COM, app must be installed):',
  'cad_probe – detect AutoCAD / SolidWorks COM availability and versions',
  'cad_run   – run a bounded op list on a CAD app:',
  '  autocad:    open{path} | entity_count | save_as{path}',
  '  solidworks: open{path} | mass_properties | save_as{path}',
].join('\n')

export function cadAvailable() {
  return process.platform === 'win32'
}

export function psQuote(value) {
  return "'" + String(value).split("'").join("''") + "'"
}

function wrap(body) {
  return [
    "$ErrorActionPreference = 'Stop'",
    '$result = $null',
    '$results = @()',
    'try {',
    body,
    '  $result = @{ ok = $true; results = $results }',
    '} catch {',
    '  $result = @{ ok = $false; error = ("" + $_.Exception.Message); results = $results }',
    '}',
    '$result | ConvertTo-Json -Depth 24 | Set-Content -Path $env:DSH_OFFICE_RESULT -Encoding UTF8',
    '',
  ].join('\n')
}

export function buildCadProbeScript() {
  return wrap([
    '$apps = @()',
    "foreach ($p in @(@{n='SolidWorks';id='SldWorks.Application'},@{n='AutoCAD';id='AutoCAD.Application'})) {",
    '  try {',
    '    $o = [Runtime.InteropServices.Marshal]::GetActiveObject($p.id); $v = "running"',
    '    $apps += @{ name = $p.n; available = $true; state = $v }',
    '  } catch {',
    '    try { $o = New-Object -ComObject $p.id; $apps += @{ name = $p.n; available = $true; state = "launchable" } }',
    '    catch { $apps += @{ name = $p.n; available = $false } }',
    '  }',
    '}',
    '$result = @{ ok = $true; apps = $apps }',
  ].join('\n'))
}

export function validateCadOps(app, ops) {
  if (!CAD_APPS.includes(app)) throw new Error('app must be autocad or solidworks')
  if (!Array.isArray(ops) || ops.length === 0) throw new Error('ops must be a non-empty array')
  const allowed = new Set(CAD_OPS[app])
  for (const op of ops) {
    if (!op || typeof op !== 'object' || !allowed.has(op.op)) throw new Error(`unsupported ${app} op: ${op && op.op}`)
    if ((op.op === 'open' || op.op === 'save_as') && !op.path) throw new Error(`${op.op} requires a path`)
  }
  return ops
}

function autocadBody(ops) {
  const lines = [
    '  $acad = $null',
    "  try { $acad = [Runtime.InteropServices.Marshal]::GetActiveObject('AutoCAD.Application') } catch { $acad = New-Object -ComObject AutoCAD.Application }",
    '  $acad.Visible = $true',
    '  $doc = $null',
  ]
  for (const op of ops) {
    if (op.op === 'open') {
      lines.push('  $doc = $acad.Documents.Open(' + psQuote(op.path) + '); $results += @{ op = "open"; name = $doc.Name }')
    } else if (op.op === 'entity_count') {
      lines.push('  $results += @{ op = "entity_count"; count = $doc.ModelSpace.Count }')
    } else if (op.op === 'save_as') {
      lines.push('  $doc.SaveAs(' + psQuote(op.path) + '); $results += @{ op = "save_as"; path = ' + psQuote(op.path) + ' }')
    }
  }
  return lines
}

function solidworksBody(ops) {
  const lines = [
    "  $sw = New-Object -ComObject SldWorks.Application",
    '  $sw.Visible = $true',
    '  $model = $null',
  ]
  for (const op of ops) {
    if (op.op === 'open') {
      lines.push('  $err = 0; $warn = 0; $model = $sw.OpenDoc6(' + psQuote(op.path) + ', 1, 1, "", [ref]$err, [ref]$warn); $results += @{ op = "open"; title = $model.GetTitle(); error = $err }')
    } else if (op.op === 'mass_properties') {
      lines.push('  $ext = $model.Extension; $mp = $ext.CreateMassProperty(); $results += @{ op = "mass_properties"; mass = $mp.Mass; volume = $mp.Volume; area = $mp.SurfaceArea }')
    } else if (op.op === 'save_as') {
      lines.push('  $model.SaveAs(' + psQuote(op.path) + '); $results += @{ op = "save_as"; path = ' + psQuote(op.path) + ' }')
    }
  }
  return lines
}

export function buildCadRunScript(app, ops) {
  const body = app === 'autocad' ? autocadBody(ops) : solidworksBody(ops)
  return wrap(body.join('\n'))
}

async function defaultRunPowershell(scriptText, { timeoutMs = 180000 } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-cad-'))
  const ps1 = join(dir, 'run.ps1')
  const resultPath = join(dir, 'result.json')
  try {
    await writeFile(ps1, scriptText, 'utf8')
    await new Promise((resolve) => {
      execFile('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1], {
        env: { ...process.env, DSH_OFFICE_RESULT: resultPath },
        timeout: timeoutMs,
        windowsHide: true,
        maxBuffer: 8 * 1024 * 1024,
      }, () => resolve())
    })
    let parsed = null
    try { parsed = JSON.parse(await readFile(resultPath, 'utf8')) } catch { parsed = null }
    return parsed || { ok: false, error: 'PowerShell produced no result JSON' }
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}

export function applyCad(ctx, defineTool, deps = {}) {
  const register = makeRegister(ctx, defineTool)
  const runPowershell = deps.runPowershell || defaultRunPowershell

  register('cad_probe', 'Detect locally installed AutoCAD / SolidWorks via COM.', {}, async () => {
    if (!cadAvailable()) return { ok: false, reason: 'non-windows', apps: [] }
    return await runPowershell(buildCadProbeScript())
  })

  register('cad_run', 'Run a bounded op list on AutoCAD or SolidWorks via COM (paths are workspace-relative).', {
    app: { type: 'string', required: true },
    ops: { type: 'array', items: { type: 'object', additionalProperties: true }, required: true },
    approve: { type: 'boolean' },
  }, async (args, exec) => {
    if (!cadAvailable()) return { ok: false, reason: 'non-windows' }
    const app = String(args.app || '').toLowerCase()
    const ops = validateCadOps(app, args.ops)
    const hasWrite = ops.some((op) => op.op === 'save_as')
    if (hasWrite && args.approve !== true) throw new Error('cad_run save_as requires approve=true (writes files)')
    const root = await ctx.workingDirectory.ensure(exec.agent, exec.signal)
    // Only open/save paths need workspace resolution; reject absolute escapes.
    const resolved = ops.map((op) => (op.path ? { ...op, path: safeResolve(root, op.path, 'path') } : op))
    const result = await runPowershell(buildCadRunScript(app, resolved))
    return { app, opCount: ops.length, ...result }
  })

  register('cad_help', 'Describe the native CAD tools and supported ops.', {}, async () => ({ ok: true, help: HELP, ops: CAD_OPS, platform: process.platform }))
}
