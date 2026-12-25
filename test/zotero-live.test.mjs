// Live smoke test against the local Zotero API (read-only). Skips automatically
// when Zotero's local API is not reachable, so CI stays green offline.
import assert from 'node:assert/strict'
import test from 'node:test'
import { itemURIFromLinks } from '../runtime/modules/zotero/lib/zotero/item-uri.js'

const BASE = 'http://127.0.0.1:23119/api/users/0'
const HEADERS = { 'Zotero-API-Version': '3' }

async function reachable() {
  try {
    const res = await fetch(BASE + '/items?limit=1', { headers: HEADERS })
    return res.ok
  } catch {
    return false
  }
}

test('live Zotero local API returns items and links normalize', async (t) => {
  if (!(await reachable())) { t.skip('Zotero local API not reachable'); return }
  const res = await fetch(BASE + '/items?limit=3', { headers: HEADERS })
  assert.equal(res.ok, true)
  const items = await res.json()
  assert.ok(Array.isArray(items))
  if (items.length) {
    const item = items[0]
    assert.equal(typeof item.key, 'string')
    assert.ok(item.data && typeof item.data.itemType === 'string')
    const uri = itemURIFromLinks(item.links)
    assert.ok(uri === undefined || /^http:\/\/zotero\.org\//.test(uri))
  }
})
