import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  checkForUpdate,
  compareVersions,
  describeStaged,
  downloadUpdateAsset,
  fetchLatestRelease,
  parseVersion,
  pickUpdateAsset,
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
  assert.equal(readCurrentVersion(), '2.6.0')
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
