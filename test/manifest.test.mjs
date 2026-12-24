import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const json = (path) => JSON.parse(read(path));

test('manifest is self-contained and localized metadata is valid', () => {
  const manifest = json('package.json');
  assert.equal(manifest.name, 'dsh-engine-mode');
  assert.equal(manifest.version, '2.0.0');
  assert.equal(manifest.dependencies, undefined);
  assert.equal(manifest.optionalDependencies, undefined);
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml');
  assert.ok(manifest.files.includes('runtime'));
  for (const locale of ['en', 'zh']) {
    const data = json(`locale/${locale}.json`);
    assert.ok(data.meta.title);
    assert.match(data.meta.description, /self-contained|自包含/i);
    const detail = data.meta.detail;
    const lines = read(detail).trim().split(/\r?\n/);
    assert.equal(lines.length, 1);
    const match = lines[0].match(/^!\[[^\]]+\]\(([^)]+)\)$/);
    assert.ok(match);
    assert.ok(existsSync(join(root, 'docs', match[1])));
  }
});

test('preset loads only embedded capability modules and native core', () => {
  const patch = read('cordis.patch.yml');
  for (const expected of [
    "name: './runtime/modules/sw-cad/lib/index.js'",
    "name: './runtime/modules/catia/lib/index.js'",
    "name: './runtime/modules/cae/lib/index.js'",
    "name: './runtime/modules/office/lib/index.js'",
    "name: './runtime/modules/zotero/lib/index.js'",
    "name: 'dsh-engine-mode'", 'engine_team_create', 'engine_memory_search',
    'engine_git', "'runtime', 'research'", "'runtime', 'modules', 'sw-cad', 'skills'",
  ]) assert.ok(patch.includes(expected), `missing ${expected}`);
  for (const forbidden of ['@local/dsh-preset-research-writing/package.json', '@vectorize-io/hindsight-coding-agents', "name: 'dsh-agent-teams'", 'dsh-purge 在 Host']) {
    assert.ok(!patch.includes(forbidden), `external runtime reference remains: ${forbidden}`);
  }
});

test('embedded modules and research skills are physically present', () => {
  const modules = join(root, 'runtime', 'modules');
  assert.deepEqual(readdirSync(modules).sort(), ['cae', 'catia', 'office', 'sw-cad', 'zotero']);
  for (const name of readdirSync(modules)) {
    const provenance = json(`runtime/modules/${name}/ENGINE-PROVENANCE.json`);
    assert.ok(provenance.version);
    assert.ok(provenance.license);
  }
  const skills = join(root, 'runtime', 'research', 'presets', 'research-writing', 'skills');
  const count = readdirSync(skills).filter((name) => existsSync(join(skills, name, 'SKILL.md'))).length;
  assert.equal(count, 75);
  assert.ok(existsSync(join(root, 'runtime', 'research', 'LICENSE')));
});

test('all local skills have frontmatter and required scripts exist', () => {
  const expected = ['document-format-studio', 'engineering-mode', 'engineering-review', 'engineering-teams', 'git-delivery', 'workspace-memory', 'writing-style-studio'];
  assert.deepEqual(readdirSync(join(root, 'skills')).sort(), expected.sort());
  for (const skill of expected) {
    const content = read(`skills/${skill}/SKILL.md`);
    assert.match(content, new RegExp(`^---\r?\nname: ${skill}\r?\ndescription: .+\r?\n---`));
  }
  for (const script of [
    'skills/engineering-review/scripts/review_gate.py',
    'skills/document-format-studio/scripts/docx_profile.py',
    'skills/writing-style-studio/scripts/style_profile.py',
    'skills/engineering-review/references/review-roles.md',
  ]) assert.ok(existsSync(join(root, script)));
});

test('capability and protocol documents are present and linked', () => {
  for (const path of ['docs/CAPABILITIES.md', 'docs/PROTOCOL.md']) {
    const content = read(path);
    assert.ok(statSync(join(root, path)).size > 4000);
    assert.match(content, /engine_team_create/);
    assert.match(content, /engine_memory_search/);
    assert.match(content, /engine_git/);
  }
  assert.match(read('README.md'), /docs\/CAPABILITIES\.md/);
  assert.match(read('README.md'), /docs\/PROTOCOL\.md/);
});

test('artwork is self-contained and within limits', () => {
  for (const path of ['icon.svg', 'docs/preview.svg']) {
    const content = read(path);
    assert.ok(statSync(join(root, path)).size <= 256 * 1024);
    assert.match(content, /^<svg /);
    assert.doesNotMatch(content, /<script|<foreignObject|<text|<image|(?:href|src)=["']https?:\/\//i);
  }
});
