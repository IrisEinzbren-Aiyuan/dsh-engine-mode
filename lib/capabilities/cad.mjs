// Native CAD adapter — drives locally installed AutoCAD / SolidWorks through Windows COM.
// No third-party packages. Requires Windows + the CAD application installed.
// Scripts are executed INLINE via `pwsh -Command -` (never written to a .ps1 file) so that
// non-ASCII (e.g. Chinese) paths are not mangled by the OEM/GBK script-file decoding path.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { makeRegister, safeResolve } from './shared.mjs'

export const CAD_APPS = ['autocad', 'solidworks']

export const CAD_OPS = {
  autocad: ['open', 'entity_count', 'geometry_report', 'verify', 'session', 'save_as'],
  solidworks: ['open', 'mass_properties', 'geometry_report', 'verify', 'session', 'save_as'],
}

const HELP = [
  'native CAD tools (Windows COM, app must be installed):',
  'cad_probe – detect AutoCAD / SolidWorks COM availability and versions',
  'cad_run   – run a bounded op list (read ops may point to read-only files outside the workspace; save_as stays inside and needs approve=true):',
  '  common:     open{path} | geometry_report | verify | session | save_as{path}',
  '  autocad:    + entity_count',
  '  solidworks: + mass_properties',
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
    "  try { $acad = [Runtime.InteropServices.Marshal]::GetActiveObject('AutoCAD.Application') } catch { $acad = $null }",
    "  if (-not $acad) { try { $acad = New-Object -ComObject AutoCAD.Application } catch { throw 'AutoCAD 未运行，且无法通过 COM 启动' } }",
    '  $acad.Visible = $true',
    '  $doc = $null',
    '  try { $doc = $acad.ActiveDocument } catch { $doc = $null }',
  ]
  for (const op of ops) {
    if (op.op === 'open') {
      lines.push('  $doc = $acad.Documents.Open(' + psQuote(op.path) + '); $results += @{ op = "open"; name = $doc.Name; path = $doc.FullName }')
    } else if (op.op === 'entity_count') {
      lines.push('  $results += @{ op = "entity_count"; count = $doc.ModelSpace.Count }')
    } else if (op.op === 'geometry_report') {
      lines.push('  $counts = @{}; foreach ($e in $doc.ModelSpace) { $n = "" + $e.ObjectName; if ($counts.ContainsKey($n)) { $counts[$n] = $counts[$n] + 1 } else { $counts[$n] = 1 } }; $results += @{ op = "geometry_report"; total = $doc.ModelSpace.Count; byType = $counts }')
    } else if (op.op === 'verify') {
      lines.push('  $doc.Regen(0); $results += @{ op = "verify"; regenerated = $true; name = $doc.Name }')
    } else if (op.op === 'session') {
      lines.push('  $results += @{ op = "session"; app = "AutoCAD"; version = ("" + $acad.Version); activeDoc = $(if ($doc) { $doc.Name } else { $null }); activePath = $(if ($doc) { $doc.FullName } else { $null }) }')
    } else if (op.op === 'save_as') {
      lines.push('  $doc.SaveAs(' + psQuote(op.path) + '); $results += @{ op = "save_as"; path = ' + psQuote(op.path) + ' }')
    }
  }
  return lines
}

function solidworksBody(ops) {
  const lines = [
    '  $sw = $null',
    "  try { $sw = [Runtime.InteropServices.Marshal]::GetActiveObject('SldWorks.Application') } catch { $sw = $null }",
    "  if (-not $sw) { try { Start-Process 'SLDWORKS' -ErrorAction Stop; Start-Sleep -Seconds 8; $sw = [Runtime.InteropServices.Marshal]::GetActiveObject('SldWorks.Application') } catch { $sw = $null } }",
    "  if (-not $sw) { throw 'SolidWorks 未运行，且无法通过 ROT 或进程启动获取 COM 对象' }",
    '  $sw.Visible = $true',
    '  $model = $null',
  ]
  for (const op of ops) {
    if (op.op === 'open') {
      lines.push('  $err = 0; $warn = 0; $model = $sw.OpenDoc6(' + psQuote(op.path) + ', 1, 1, "", [ref]$err, [ref]$warn); $results += @{ op = "open"; title = $model.GetTitle(); path = $model.GetPathName(); error = $err }')
    } else if (op.op === 'mass_properties') {
      lines.push('  $ext = $model.Extension; $mp = $ext.CreateMassProperty(); $results += @{ op = "mass_properties"; mass = $mp.Mass; volume = $mp.Volume; area = $mp.SurfaceArea }')
    } else if (op.op === 'geometry_report') {
      lines.push('  $ext = $model.Extension; $mp = $ext.CreateMassProperty(); $features = $model.GetFeatureCount(); $results += @{ op = "geometry_report"; mass = $mp.Mass; volume = $mp.Volume; area = $mp.SurfaceArea; features = $features }')
    } else if (op.op === 'verify') {
      lines.push('  $rebuilt = $model.EditRebuild3(); $results += @{ op = "verify"; rebuilt = [bool]$rebuilt }')
    } else if (op.op === 'session') {
      lines.push('  $results += @{ op = "session"; app = "SolidWorks"; version = ("" + $sw.RevisionNumber); activeDoc = $(if ($model) { $model.GetTitle() } else { $null }); activePath = $(if ($model) { $model.GetPathName() } else { $null }) }')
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

function spawnShell(scriptText, env) {
  const shells = ['pwsh', 'powershell']
  return new Promise((resolvePromise) => {
    let idx = 0
    const attempt = () => {
      const shell = shells[idx]
      let settled = false
      const child = spawn(shell, ['-NoProfile', '-NonInteractive', '-Command', '-'], { env, windowsHide: true })
      child.on('error', () => {
        if (settled) return
        settled = true
        if (idx < shells.length - 1) { idx += 1; attempt() } else resolvePromise(false)
      })
      child.on('close', () => { if (settled) return; settled = true; resolvePromise(true) })
      try { child.stdin.write(scriptText, 'utf8'); child.stdin.end() } catch { /* close/error will resolve */ }
    }
    attempt()
  })
}

async function defaultRunPowershell(scriptText, { timeoutMs = 180000 } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-cad-'))
  const resultPath = join(dir, 'result.json')
  try {
    const started = await spawnShell(scriptText, { ...process.env, DSH_OFFICE_RESULT: resultPath })
    let parsed = null
    try { parsed = JSON.parse(await readFile(resultPath, 'utf8')) } catch { parsed = null }
    if (parsed) return parsed
    return { ok: false, error: started ? 'PowerShell 未产出结果 JSON' : '无法启动 pwsh / powershell' }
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

  register('cad_run', 'Run a bounded op list on AutoCAD or SolidWorks via COM. Read ops (open/entity_count/mass_properties/geometry_report/verify/session) may point to read-only files outside the workspace; save_as stays workspace-relative and needs approve=true.', {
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
    const resolved = ops.map((op) => {
      if (!op.path) return op
      // save_as must stay inside the workspace; read ops (open) may reference external read-only files.
      if (op.op === 'save_as') return { ...op, path: safeResolve(root, op.path, 'path') }
      return { ...op, path: isAbsolute(op.path) ? resolve(op.path) : resolve(root, op.path) }
    })
    const result = await runPowershell(buildCadRunScript(app, resolved))
    return { app, opCount: ops.length, ...result }
  })

  register('cad_help', 'Describe the native CAD tools and supported ops.', {}, async () => ({ ok: true, help: HELP, ops: CAD_OPS, platform: process.platform }))
}
