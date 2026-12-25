// Unit tests for the Zotero note-HTML helpers extracted from client.js into note-html.js.
import assert from 'node:assert/strict'
import test from 'node:test'
import { toPlainText, sanitizeNoteHtml, NOTE_MAX_BYTES } from '../runtime/modules/zotero/lib/zotero/note-html.js'

test('toPlainText strips tags, decodes entities, collapses whitespace', () => {
  assert.equal(toPlainText('<p>Hello&nbsp;World &amp; more</p>'), 'Hello World & more')
  assert.equal(toPlainText('<a href="x">A</a><b>B</b>'), 'A B')
  assert.equal(toPlainText('  <i> </i> '), '')
  assert.equal(toPlainText('<p>&#65;&#x42;</p>'), 'AB')
})

test('sanitizeNoteHtml removes scripts, event/data attrs and js urls, caps img width', () => {
  const out = sanitizeNoteHtml('<div><script>alert(1)</script><span onclick="x()">hi</span><a href="javascript:evil()">l</a></div>')
  assert.ok(!/script/i.test(out))
  assert.ok(!/onclick/i.test(out))
  assert.ok(!/javascript:/i.test(out))
  assert.match(out, /hi/)
  const img = sanitizeNoteHtml('<img src="a.png">')
  assert.match(img, /max-width:100%/)
  const img2 = sanitizeNoteHtml('<img src="a.png" style="width:10px">')
  assert.equal((img2.match(/max-width:100%/g) || []).length, 0)
})

test('NOTE_MAX_BYTES is the expected 200 KB limit', () => {
  assert.equal(NOTE_MAX_BYTES, 200 * 1024)
})
