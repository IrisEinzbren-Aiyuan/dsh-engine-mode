// Native Office adapter — drives locally installed Microsoft Office / WPS through Windows COM
// via PowerShell. No third-party packages. Requires Windows + an Office-compatible app.
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join } from 'node:path'
import { makeRegister, safeResolve } from './shared.mjs'

const HELP = [
  'native Office tools:',
  'office_status  – detect Word / Excel / PowerPoint COM availability and versions',
  'office_read    – extract text/paragraphs (word), sheet values (excel), slide texts (pptx) as JSON',
  'office_render  – export a document to PDF for visual review',
  'office_edit    – guarded edits: word {op:replace|appendParagraph}, excel {op:setCell} (requires approve=true)',
].join('\n')

export function officeAvailable() {
  return process.platform === 'win32'
}

// Escape a value into a PowerShell single-quoted literal.
export function psQuote(value) {
  return "'" + String(value).split("'").join("''") + "'"
}

function wrap(body) {
  return [
    "$ErrorActionPreference = 'Stop'",
    '$result = $null',
    'try {',
    body,
    '} catch {',
    '  $result = @{ ok = $false; error = ("" + $_.Exception.Message) }',
    '}',
    '$result | ConvertTo-Json -Depth 24 | Set-Content -Path $env:DSH_OFFICE_RESULT -Encoding UTF8',
    '',
  ].join('\n')
}

export function buildStatusScript() {
  return wrap([
    '$apps = @()',
    "foreach ($p in @(@{n='Word';id='Word.Application'},@{n='Excel';id='Excel.Application'},@{n='PowerPoint';id='PowerPoint.Application'})) {",
    '  try {',
    '    $o = New-Object -ComObject $p.id',
    '    $v = $o.Version',
    '    try { $o.Quit() } catch {}',
    '    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($o)',
    '    $apps += @{ name = $p.n; available = $true; version = $v }',
    '  } catch { $apps += @{ name = $p.n; available = $false } }',
    '}',
    '$result = @{ ok = $true; apps = $apps }',
  ].join('\n'))
}

export function buildReadScript(inputPath) {
  const p = psQuote(inputPath)
  return wrap([
    '$path = ' + p,
    '$ext = [IO.Path]::GetExtension($path).ToLower()',
    "if ($ext -in '.docx','.doc') {",
    '  $app = New-Object -ComObject Word.Application; $app.Visible = $false',
    '  try {',
    '    $doc = $app.Documents.Open($path, $false, $true)',
    '    $paras = @(); foreach ($x in $doc.Paragraphs) { $paras += ($x.Range.Text -replace "[`r`n]", "") }',
    '    $result = @{ ok = $true; kind = "word"; paragraphCount = $paras.Count; text = $doc.Content.Text; paragraphs = $paras }',
    '    $doc.Close($false)',
    '  } finally { $app.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app) }',
    "} elseif ($ext -in '.xlsx','.xls') {",
    '  $app = New-Object -ComObject Excel.Application; $app.Visible = $false; $app.DisplayAlerts = $false',
    '  try {',
    '    $wb = $app.Workbooks.Open($path); $sheets = @()',
    '    foreach ($ws in $wb.Worksheets) {',
    '      $rows = @(); $used = $ws.UsedRange',
    '      foreach ($r in $used.Rows) { $cells = @(); foreach ($c in $r.Cells) { $cells += ("" + $c.Text) }; $rows += ,$cells }',
    '      $sheets += @{ name = $ws.Name; rows = $rows }',
    '    }',
    '    $result = @{ ok = $true; kind = "excel"; sheets = $sheets }',
    '    $wb.Close($false)',
    '  } finally { $app.Quit() }',
    "} elseif ($ext -in '.pptx','.ppt') {",
    '  $app = New-Object -ComObject PowerPoint.Application',
    '  try {',
    '    $pres = $app.Presentations.Open($path, $true, $false, $false); $slides = @()',
    '    foreach ($s in $pres.Slides) { $texts = @(); foreach ($sh in $s.Shapes) { if ($sh.HasTextFrame -eq -1 -and $sh.TextFrame.HasText -eq -1) { $texts += $sh.TextFrame.TextRange.Text } }; $slides += @{ index = $s.SlideIndex; texts = $texts } }',
    '    $result = @{ ok = $true; kind = "pptx"; slides = $slides }',
    '    $pres.Close()',
    '  } finally { $app.Quit() }',
    '} else { throw "unsupported office extension: $ext" }',
  ].join('\n'))
}

export function buildRenderScript(inputPath, outputPath) {
  const input = psQuote(inputPath)
  const output = psQuote(outputPath)
  return wrap([
    '$in = ' + input,
    '$out = ' + output,
    '$ext = [IO.Path]::GetExtension($in).ToLower()',
    "if ($ext -in '.docx','.doc') {",
    '  $app = New-Object -ComObject Word.Application; $app.Visible = $false',
    '  try { $doc = $app.Documents.Open($in, $false, $true); $doc.ExportAsFixedFormat($out, 17); $doc.Close($false); $result = @{ ok = $true; output = $out } }',
    '  finally { $app.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app) }',
    "} elseif ($ext -in '.xlsx','.xls') {",
    '  $app = New-Object -ComObject Excel.Application; $app.Visible = $false; $app.DisplayAlerts = $false',
    '  try { $wb = $app.Workbooks.Open($in); $wb.ExportAsFixedFormat(0, $out); $wb.Close($false); $result = @{ ok = $true; output = $out } }',
    '  finally { $app.Quit() }',
    "} elseif ($ext -in '.pptx','.ppt') {",
    '  $app = New-Object -ComObject PowerPoint.Application',
    '  try { $pres = $app.Presentations.Open($in, $true, $false, $false); $pres.SaveAs($out, 32); $pres.Close(); $result = @{ ok = $true; output = $out } }',
    '  finally { $app.Quit() }',
    '} else { throw "unsupported office extension: $ext" }',
  ].join('\n'))
}

export function validateEditOps(ops) {
  if (!Array.isArray(ops) || ops.length === 0) throw new Error('ops must be a non-empty array')
  for (const op of ops) {
    if (!op || typeof op !== 'object') throw new Error('each op must be an object')
    if (!['replace', 'appendParagraph', 'setCell'].includes(op.op)) throw new Error('unsupported op: ' + op.op)
  }
  return ops
}

export function buildEditScript(inputPath, ops) {
  const p = psQuote(inputPath)
  const lines = [
    '$path = ' + p,
    '$ext = [IO.Path]::GetExtension($path).ToLower()',
    '$applied = 0',
    "if ($ext -in '.docx','.doc') {",
    '  $app = New-Object -ComObject Word.Application; $app.Visible = $false',
    '  try {',
    '    $doc = $app.Documents.Open($path, $false, $false)',
  ]
  for (const op of ops) {
    if (op.op === 'replace') {
      lines.push('    $null = $doc.Content.Find.Execute(' + [
        psQuote(op.find ?? ''), '$false', '$false', '$false', '$false', '$false', '$true', '1', '$false', psQuote(op.replace ?? ''), '2',
      ].join(', ') + '); $applied++')
    } else if (op.op === 'appendParagraph') {
      lines.push('    $doc.Content.InsertAfter(' + psQuote(String(op.text ?? '') + '\r') + '); $applied++')
    }
  }
  lines.push(
    '    $doc.Save(); $doc.Close($false); $result = @{ ok = $true; kind = "word"; applied = $applied }',
    '  } finally { $app.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app) }',
    "} elseif ($ext -in '.xlsx','.xls') {",
    '  $app = New-Object -ComObject Excel.Application; $app.Visible = $false; $app.DisplayAlerts = $false',
    '  try {',
    '    $wb = $app.Workbooks.Open($path)',
  )
  for (const op of ops) {
    if (op.op === 'setCell') {
      lines.push('    $wb.Worksheets.Item(' + psQuote(op.sheet || '') + ').Range(' + psQuote(op.cell || 'A1') + ').Value2 = ' + psQuote(op.value ?? '') + '; $applied++')
    }
  }
  lines.push(
    '    $wb.Save(); $wb.Close($false); $result = @{ ok = $true; kind = "excel"; applied = $applied }',
    '  } finally { $app.Quit() }',
    '} else { throw "unsupported office extension: $ext" }',
  )
  return wrap(lines.join('\n'))
}

async function defaultRunPowershell(scriptText, { timeoutMs = 120000 } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-office-'))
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
    if (!parsed) return { ok: false, error: 'PowerShell produced no result JSON' }
    return parsed
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}

export function applyOffice(ctx, defineTool, deps = {}) {
  const register = makeRegister(ctx, defineTool)
  const runPowershell = deps.runPowershell || defaultRunPowershell
  const workspace = (exec) => ctx.workingDirectory.ensure(exec.agent, exec.signal)

  register('office_status', 'Detect locally installed Office apps via COM (Word/Excel/PowerPoint) and their versions.', {}, async () => {
    if (!officeAvailable()) return { ok: false, reason: 'non-windows', apps: [] }
    return await runPowershell(buildStatusScript())
  })

  register('office_read', 'Read an Office document (text/paragraphs, sheet values, or slide texts) as JSON via COM.', {
    path: { type: 'string', required: true },
  }, async (args, exec) => {
    if (!officeAvailable()) return { ok: false, reason: 'non-windows' }
    const root = await workspace(exec)
    const abs = safeResolve(root, args.path, 'path')
    const result = await runPowershell(buildReadScript(abs))
    return { path: args.path, ...result }
  })

  register('office_render', 'Export an Office document to PDF via COM for visual review.', {
    path: { type: 'string', required: true },
    output: { type: 'string' },
  }, async (args, exec) => {
    if (!officeAvailable()) return { ok: false, reason: 'non-windows' }
    const root = await workspace(exec)
    const abs = safeResolve(root, args.path, 'path')
    const outRel = args.output || (basename(abs, extname(abs)) + '.pdf')
    const outAbs = args.output ? safeResolve(root, args.output, 'output') : join(dirname(abs), outRel)
    const result = await runPowershell(buildRenderScript(abs, outAbs))
    return { input: args.path, output: outRel, ...result }
  })

  register('office_edit', 'Guarded edits to an Office document via COM (word replace/appendParagraph, excel setCell). Requires approve=true.', {
    path: { type: 'string', required: true },
    ops: { type: 'array', items: { type: 'object', additionalProperties: true } },
    approve: { type: 'boolean' },
  }, async (args, exec) => {
    if (!officeAvailable()) return { ok: false, reason: 'non-windows' }
    if (args.approve !== true) throw new Error('office_edit requires approve=true (destructive write)')
    const ops = validateEditOps(args.ops)
    const root = await workspace(exec)
    const abs = safeResolve(root, args.path, 'path')
    const result = await runPowershell(buildEditScript(abs, ops))
    return { path: args.path, opCount: ops.length, ...result }
  })

  register('office_help', 'Describe the native Office tools.', {}, async () => ({ ok: true, help: HELP, platform: process.platform }))
}
