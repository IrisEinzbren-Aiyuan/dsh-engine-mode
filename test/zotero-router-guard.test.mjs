// Unit tests for the Zotero host request-guard / status mapping extracted from router.js.
import assert from 'node:assert/strict'
import test from 'node:test'
import { isLoopbackHost, isTrusted, WRITE_ACTIONS, STATUS_BY_CODE } from '../runtime/modules/zotero/lib/host/request-guard.js'

test('isLoopbackHost accepts loopback host headers', () => {
  assert.equal(isLoopbackHost('localhost:23119'), true)
  assert.equal(isLoopbackHost('127.0.0.1'), true)
  assert.equal(isLoopbackHost('127.0.0.1:23119'), true)
  assert.equal(isLoopbackHost('[::1]:23119'), true)
  assert.equal(isLoopbackHost('evil.example.com'), false)
  assert.equal(isLoopbackHost(undefined), false)
})

test('isTrusted rejects cross-site and non-loopback hosts', () => {
  assert.equal(isTrusted({ headers: { host: '127.0.0.1:23119' } }), true)
  assert.equal(isTrusted({ headers: { host: '127.0.0.1:23119', 'sec-fetch-site': 'cross-site' } }), false)
  assert.equal(isTrusted({ headers: { host: 'evil.example' } }), false)
})

test('WRITE_ACTIONS flags mutating/privileged actions', () => {
  for (const a of ['note-create', 'annotation-delete', 'translate', 'journal-tags']) assert.equal(WRITE_ACTIONS.has(a), true)
  assert.equal(WRITE_ACTIONS.has('list-items'), false)
})

test('STATUS_BY_CODE maps error codes to HTTP status', () => {
  assert.equal(STATUS_BY_CODE.zotero_stale, 412)
  assert.equal(STATUS_BY_CODE.zotero_unreachable, 502)
  assert.equal(STATUS_BY_CODE.translate_unavailable, 503)
})
