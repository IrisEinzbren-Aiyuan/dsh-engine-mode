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
  assert.equal(manifest.version, '2.7.0');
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

test('embedded modules are Host-only and never advertise missing client bundles', () => {
  const modules = join(root, 'runtime', 'modules');
  for (const name of readdirSync(modules)) {
    const manifest = json(`runtime/modules/${name}/package.json`);
    assert.equal(manifest.dsh?.client, undefined, `${name} must not declare dsh.client`);
  }
});

test('console registers a web client sidebar entry and host API routes', () => {
  const manifest = json('package.json');
  assert.equal(manifest.exports['./client'], './client.js');
  assert.equal(manifest.dsh.client.platform, 'web');
  assert.ok(manifest.files.includes('client.js'));
  const client = read('client.js');
  assert.match(client, /window\.__ModuleLoader__\.load/);
  assert.match(client, /id: 'dsh-engine-mode'/);
  assert.match(client, /sidebar\.panellist/);
  assert.match(client, /name: 'main'/);
  assert.match(client, /\/engine-mode-console\/api/);
  assert.match(client, /reviewLoop/);
  assert.match(client, /em-review-loop/);
  assert.match(client, /templateFolder/);
  assert.match(client, /模板文件夹/);
  const nativeSource = read('lib/native.mjs');
  assert.match(nativeSource, /register\('engine_ref'/);
  assert.match(nativeSource, /resolveRef\(/);
  assert.match(read('cordis.patch.yml'), /歧义与分歧必须提问/);
  assert.match(read('docs/PROTOCOL.md'), /engine_ref/);
  const patch = read('cordis.patch.yml');
  assert.match(patch, /name: '\.\/lib\/console\.mjs'/);
  assert.doesNotMatch(patch, /蒸馏|writing-style-studio/);
  assert.ok(existsSync(join(root, 'lib', 'console.mjs')));
  assert.ok(existsSync(join(root, 'lib', 'customization.mjs')));
});

test('engine-mode preset supplies the plan-mode section required by current DSH', () => {
  const patch = read('cordis.patch.yml');
  assert.match(patch, /name: '@deepseek-ai\/dsh-plan-mode'\r?\n\s+config:\s*\r?\n\s+section: \|\s*\r?\n\s+\S/);
});

test('engine-mode ships the right sidebar team visualization', () => {
  const manifest = json('package.json');
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-sidebar-right'));
  const client = read('client.js');
  assert.match(client, /sidebar\.right\.pane\.tab/);
  assert.match(client, /sidebarRightTabs/);
  assert.match(client, /openResource/);
  assert.match(client, /engine-teams/);
  assert.match(client, /TeamPanel/);
  assert.ok(existsSync(join(root, 'lib', 'teams.mjs')));
  const consoleSource = read('lib/console.mjs');
  assert.match(consoleSource, /'\/teams'/);
  assert.match(consoleSource, /'\/team'/);
  assert.match(read('docs/PROTOCOL.md'), /\/engine-mode-console\/api\/teams/);
});

test('engine-mode ships GitHub auto-update in the console basic config', () => {
  assert.ok(existsSync(join(root, 'lib', 'update.mjs')));
  const update = read('lib/update.mjs');
  assert.match(update, /IrisEinzbren-Aiyuan\/dsh-engine-mode/);
  assert.match(update, /updates/);
  const client = read('client.js');
  assert.match(client, /autoUpdate/);
  assert.match(client, /\/update/);
  assert.match(client, /自动获取更新/);
  assert.ok(json('package.json').scripts['test:update']);
  assert.match(read('docs/PROTOCOL.md'), /\/engine-mode-console\/api\/update/);
});

test('engine-mode ships the workspace squad member pool and coordinator rules', () => {
  const native = read('lib/native.mjs');
  for (const tool of ['engine_member_list', 'engine_member_propose', 'engine_member_apply', 'engine_member_status']) {
    assert.match(native, new RegExp("register\\('" + tool + "'"));
  }
  assert.match(native, /不在可用成员池/);
  assert.match(read('cordis.patch.yml'), /成员池与主对话职责/);
  assert.match(read('docs/PROTOCOL.md'), /members\.json/);
  assert.match(read('docs/PROTOCOL.md'), /engine_member_apply/);
  // Visualization correlates with the member pool (pool section + merged graph nodes).
  assert.match(read('client.js'), /成员池（小队）/);
  assert.match(read('client.js'), /buildGraphNodes/);
});

test('all local skills have frontmatter and required scripts exist', () => {
  const expected = ['document-format-studio', 'engineering-mode', 'engineering-review', 'engineering-teams', 'git-delivery', 'workspace-memory'];
  const present = readdirSync(join(root, 'skills')).filter((name) => existsSync(join(root, 'skills', name, 'SKILL.md')));
  assert.deepEqual(present.sort(), expected.sort());
  for (const skill of expected) {
    const content = read(`skills/${skill}/SKILL.md`);
    assert.match(content, new RegExp(`^---\r?\nname: ${skill}\r?\ndescription: .+\r?\n---`));
  }
  for (const script of [
    'skills/engineering-review/scripts/review_gate.js',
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
