// Characterization tests for the dsh-engine-mode Zotero domain helpers.
// These modules are pure (node builtins only) and form the safety net that lets
// the larger client.js / router.js be sub-modularized without a live Zotero.
import assert from 'node:assert/strict'
import test from 'node:test'
import { canonicalItemURI, itemURIFromLinks } from '../runtime/modules/zotero/lib/zotero/item-uri.js'
import { parsePdfPosition } from '../runtime/modules/zotero/lib/zotero/pdf-position.js'

test('canonicalItemURI normalizes Zotero object URLs', () => {
  assert.equal(canonicalItemURI('https://www.zotero.org/users/123/items/ABCD1234'), 'http://zotero.org/users/123/items/ABCD1234')
  assert.equal(canonicalItemURI('http://zotero.org/groups/42/items/ABCD1234/'), 'http://zotero.org/groups/42/items/ABCD1234')
  assert.equal(canonicalItemURI('https://zotero.org/users/local/abc12/items/ABCD1234'), 'http://zotero.org/users/local/abc12/items/ABCD1234')
  assert.equal(canonicalItemURI('nope'), undefined)
  assert.equal(canonicalItemURI(123), undefined)
})

test('itemURIFromLinks prefers alternate link and falls back to loopback self link', () => {
  assert.equal(itemURIFromLinks({ alternate: { href: 'https://www.zotero.org/users/9/items/ZZZZ9999' } }), 'http://zotero.org/users/9/items/ZZZZ9999')
  assert.equal(itemURIFromLinks({ self: { href: 'http://127.0.0.1:23119/api/users/0/items/ABCD1234' } }), 'http://zotero.org/users/0/items/ABCD1234')
  assert.equal(itemURIFromLinks({ self: { href: 'https://example.com/api/users/0/items/ABCD1234' } }), undefined)
  assert.equal(itemURIFromLinks({}), undefined)
})

test('parsePdfPosition validates and normalizes annotation geometry', () => {
  assert.equal(parsePdfPosition(null), null)
  assert.equal(parsePdfPosition('not-json'), null)
  assert.equal(parsePdfPosition('{}'), null)
  assert.equal(parsePdfPosition(JSON.stringify({ pageIndex: 1 })), null)
  const ok = parsePdfPosition(JSON.stringify({ pageIndex: 2, rects: [[1, 2, 3, 4], [0, 0, 1]], width: 100, fontSize: 12, rotation: 0 }))
  assert.equal(ok.pageIndex, 2)
  assert.deepEqual(ok.rects, [[1, 2, 3, 4]])
  assert.equal(ok.width, 100)
  assert.equal(ok.fontSize, 12)
  assert.equal(ok.rotation, 0)
  const pathsOnly = parsePdfPosition(JSON.stringify({ pageIndex: 0, paths: [[0, 0, 10, 10]] }))
  assert.deepEqual(pathsOnly.paths, [[0, 0, 10, 10]])
})
