import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  backupInstalled,
  checkForUpdate,
  classifyVersionChange,
  cleanupStaged,
  compareVersions,
  describeStaged,
  downloadUpdateAsset,
  fetchLatestRelease,
  installUpdate,
  parseVersion,
  pickUpdateAsset,
  pluginBackupsRoot,
  readCurrentVersion,
  updatesRoot,
} from '../lib/update.mjs'

function jsonFetch(payload) {
  return async () => ({ ok: true, status: 200, json: async () => payload })
}

function binaryFetch(bytes) {
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  return async () => ({ ok: true, status: 200, arrayBuffer: async () => ab })
}

const releaseJson = {
  tag_name: 'v2.7.0',
  name: 'dsh-engine-mode v2.7.0',
  html_url: 'https://github.com/IrisEinzbren-Aiyuan/dsh-engine-mode/releases/tag/v2.7.0',
  published_at: '2026-12-26T00:00:00Z',
  body: 'notes',
  assets: [
    { name: 'dsh-engine-mode-2.7.0.tgz', browser_download_url: 'https://github.com/x/y/releases/download/v2.7.0/a.tgz', size: 100, content_type: 'application/gzip' },
    { name: 'dsh-engine-mode-2.7.0-source.tar.gz', browser_download_url: 'https://github.com/x/y/releases/download/v2.7.0/source.tar.gz', size: 90, content_type: 'application/gzip' },
  ],
}

test('parseVersion and compareVersions handle v-prefixes and numeric ordering', () => {
  assert.deepEqual(parseVersion('v2.7.0'), [2, 7, 0])
  assert.deepEqual(parseVersion('2.7.0-beta'), [2, 7, 0])
  assert.equal(parseVersion('nightly'), null)
  assert.equal(compareVersions('2.6.0', '2.7.0'), -1)
  assert.equal(compareVersions('v2.7.0', '2.7.0'), 0)
  assert.equal(compareVersions('2.10.0', '2.9.0'), 1)
  assert.equal(compareVersions('bad', '2.0.0'), 0)
})

test('pickUpdateAsset prefers the source tarball, then any archive', () => {
  const normalized = releaseJson.assets.map((a) => ({ name: a.name, url: a.browser_download_url }))
  const picked = pickUpdateAsset(normalized)
  assert.equal(picked.name, 'dsh-engine-mode-2.7.0-source.tar.gz')
  assert.equal(pickUpdateAsset([{ name: 'x.zip', url: 'https://github.com/x' }]).name, 'x.zip')
  assert.equal(pickUpdateAsset([]), null)
  assert.equal(pickUpdateAsset(null), null)
})

test('fetchLatestRelease normalizes release metadata and assets', async () => {
  const release = await fetchLatestRelease({ fetchImpl: jsonFetch(releaseJson) })
  assert.equal(release.version, '2.7.0')
  assert.equal(release.tag, 'v2.7.0')
  assert.equal(release.assets.length, 2)
  assert.equal(release.assets[0].url, 'https://github.com/x/y/releases/download/v2.7.0/a.tgz')
  assert.equal(release.htmlUrl.includes('releases/tag/v2.7.0'), true)
})

test('checkForUpdate compares installed version against latest', async () => {
  const newer = await checkForUpdate({ current: '2.6.0', fetchImpl: jsonFetch(releaseJson) })
  assert.equal(newer.updateAvailable, true)
  assert.equal(newer.latest, '2.7.0')
  assert.ok(newer.asset)
  const same = await checkForUpdate({ current: '2.7.0', fetchImpl: jsonFetch(releaseJson) })
  assert.equal(same.updateAvailable, false)
  const ahead = await checkForUpdate({ current: '2.8.0', fetchImpl: jsonFetch(releaseJson) })
  assert.equal(ahead.updateAvailable, false)
})

test('readCurrentVersion matches the package version', () => {
  assert.equal(readCurrentVersion(), '1.5.0')
})

test('downloadUpdateAsset stages the package under DSH_HOME and describeStaged finds it', async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'engine-update-'))
  const prev = process.env.DSH_HOME
  process.env.DSH_HOME = home
  t.after(() => {
    if (prev === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prev
    rmSync(home, { recursive: true, force: true })
  })
  const bytes = Buffer.from('package-bytes-here')
  const asset = { name: 'pkg.tgz', url: 'https://github.com/IrisEinzbren-Aiyuan/dsh-engine-mode/releases/download/v2.7.0/pkg.tgz', size: bytes.length }
  const result = await downloadUpdateAsset(asset, { version: '2.7.0', fetchImpl: binaryFetch(bytes) })
  assert.equal(result.bytes, bytes.length)
  assert.ok(result.path.startsWith(updatesRoot()))
  assert.equal(readFileSync(result.path, 'utf8'), 'package-bytes-here')
  assert.equal(statSync(result.path).size, bytes.length)
  const staged = await describeStaged('2.7.0')
  assert.ok(staged)
  assert.equal(staged.path, result.path)
  assert.equal(staged.bytes, bytes.length)
})

test('downloadUpdateAsset refuses untrusted or non-https hosts', async () => {
  await assert.rejects(() => downloadUpdateAsset({ name: 'x', url: 'http://github.com/x' }, { fetchImpl: binaryFetch(Buffer.from('x')) }), /untrusted host/)
  await assert.rejects(() => downloadUpdateAsset({ name: 'x', url: 'https://evil.example/x' }, { fetchImpl: binaryFetch(Buffer.from('x')) }), /untrusted host/)
  await assert.rejects(() => downloadUpdateAsset({ name: 'x' }, {}), /missing asset url/)
})

test('classifyVersionChange follows VerX.Y.Z rule (X=大 / Y=中 / Z=小)', () => {
  assert.equal(classifyVersionChange('2.7.0', '3.0.0'), 'major')
  assert.equal(classifyVersionChange('2.7.0', '2.8.0'), 'minor')
  assert.equal(classifyVersionChange('2.7.0', '2.7.1'), 'patch')
  assert.equal(classifyVersionChange('2.7.1', '2.7.0'), null)
  assert.equal(classifyVersionChange('2.7.0', '2.7.0'), null)
  assert.equal(classifyVersionChange('bad', '2.8.0'), null)
})

test('installUpdate overwrites the plugin dir and cleans staged installers/packages', async (t) => {
  const srcDir = mkdtempSync(join(tmpdir(), 'engine-src-'))
  const home = mkdtempSync(join(tmpdir(), 'engine-home-'))
  const target = mkdtempSync(join(tmpdir(), 'engine-target-'))
  const prev = process.env.DSH_HOME
  process.env.DSH_HOME = home
  t.after(() => {
    if (prev === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prev
    for (const d of [srcDir, home, target]) rmSync(d, { recursive: true, force: true })
  })
  writeFileSync(join(srcDir, 'client.js'), '// new build\n', 'utf8')
  writeFileSync(join(srcDir, 'package.json'), JSON.stringify({ name: 'dsh-engine-mode', version: '2.7.1' }), 'utf8')
  writeFileSync(join(target, 'client.js'), '// old build\n', 'utf8')
  writeFileSync(join(target, 'stale.txt'), 'keep', 'utf8')
  // Pre-existing old staged package that must be deleted by cleanup.
  mkdirSync(join(home, 'engine-mode', 'updates', '0.0.1'), { recursive: true })
  writeFileSync(join(home, 'engine-mode', 'updates', '0.0.1', 'old.tgz'), 'old', 'utf8')

  const archive = join(home, 'pkg.tgz')
  try {
    execFileSync('tar', ['-czf', archive, '-C', srcDir, '.'], { stdio: 'ignore' })
  } catch {
    t.skip('tar not available on this platform')
    return
  }
  const bytes = readFileSync(archive)
  const fetchImpl = async () => ({ ok: true, status: 200, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) })
  const result = await installUpdate(
    { name: 'dsh-engine-mode-2.7.1-source.tar.gz', url: 'https://github.com/IrisEinzbren-Aiyuan/dsh-engine-mode/releases/download/v2.7.1/pkg.tgz' },
    { version: '2.7.1', pluginRoot: target, fetchImpl },
  )
  assert.equal(result.installed, true)
  assert.ok(result.files >= 2)
  assert.equal(readFileSync(join(target, 'client.js'), 'utf8'), '// new build\n')
  assert.equal(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version, '2.7.1')
  assert.equal(readFileSync(join(target, 'stale.txt'), 'utf8'), 'keep') // copy-over, not delete
  // Installer body + old package removed.
  assert.equal(existsSync(join(home, 'engine-mode', 'updates', '0.0.1')), false)
  assert.deepEqual(readdirSync(updatesRoot()), [])
  assert.ok(result.removed.length >= 1)
  // The version being replaced is archived before the overwrite and kept.
  assert.ok(result.backup)
  assert.ok(result.backup.path.startsWith(pluginBackupsRoot()))
  assert.equal(readFileSync(join(result.backup.path, 'client.js'), 'utf8'), '// old build\n')
  assert.ok(existsSync(join(result.backup.path, 'stale.txt')))
})

test('backupInstalled archives the installed version and cleanupStaged never deletes it', async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'engine-home-'))
  const inst = mkdtempSync(join(tmpdir(), 'engine-inst-'))
  const empty = mkdtempSync(join(tmpdir(), 'engine-empty-'))
  const prev = process.env.DSH_HOME
  process.env.DSH_HOME = home
  t.after(() => {
    if (prev === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prev
    for (const d of [home, inst, empty]) rmSync(d, { recursive: true, force: true })
  })
  writeFileSync(join(inst, 'package.json'), JSON.stringify({ name: 'dsh-engine-mode', version: '2.6.0' }), 'utf8')
  writeFileSync(join(inst, 'client.js'), '// 2.6.0 build\n', 'utf8')

  const backup = await backupInstalled(inst)
  assert.ok(backup)
  assert.equal(backup.version, '2.6.0')
  assert.ok(backup.files >= 2)
  assert.ok(backup.path.startsWith(pluginBackupsRoot()))
  assert.equal(readFileSync(join(backup.path, 'client.js'), 'utf8'), '// 2.6.0 build\n')
  assert.equal(JSON.parse(readFileSync(join(backup.path, 'package.json'), 'utf8')).version, '2.6.0')

  // An empty / missing target has nothing to archive.
  assert.equal(await backupInstalled(empty), null)
  assert.equal(await backupInstalled(join(home, 'does-not-exist')), null)

  // cleanupStaged() only clears updates/ — the plugin-backups archive survives.
  mkdirSync(join(home, 'engine-mode', 'updates', 'x'), { recursive: true })
  writeFileSync(join(home, 'engine-mode', 'updates', 'x', 'pkg.tgz'), 'old', 'utf8')
  await cleanupStaged()
  assert.deepEqual(readdirSync(updatesRoot()), [])
  assert.ok(existsSync(join(backup.path, 'client.js')))
})

