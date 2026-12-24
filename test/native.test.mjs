import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { applyNative } from '../lib/native.mjs';
import { catalogPath, profilePath, writeJsonAtomic } from '../lib/customization.mjs';

async function harness() {
  const workspace = await mkdtemp(join(tmpdir(), 'engine-native-'));
  const tools = new Map();
  const sections = [];
  const ctx = {
    workingDirectory: { ensure: async () => workspace },
    tools: { register: (tool) => { tools.set(tool.name, tool); } },
    systemPrompt: { section: (section) => { sections.push(section); return () => {}; } },
    effect: (fn) => fn(),
  };
  applyNative(ctx, (tool) => tool);
  const exec = { agent: { id: 'test' }, signal: new AbortController().signal };
  const call = (name, args) => {
    const tool = tools.get(name);
    assert.ok(tool, `missing tool ${name}`);
    return tool.execute(args, exec);
  };
  return { workspace, tools, sections, call, cleanup: () => rm(workspace, { recursive: true, force: true }) };
}

test('native teams exchange messages and artifact hashes without external plugins', async (t) => {
  const h = await harness();
  t.after(h.cleanup);
  assert.equal(h.tools.has('engine_team_create'), true);
  await h.call('engine_team_create', { teamId: 'team-01', title: 'Native team', members: ['cad', 'reviewer'] });
  await h.call('engine_team_send', { teamId: 'team-01', from: 'cad', to: 'reviewer', subject: 'Model ready', body: 'Review model.step' });
  await h.call('engine_team_send', { teamId: 'team-01', from: 'captain', to: '*', subject: 'Units', body: 'Use millimetres' });
  const inbox = await h.call('engine_team_inbox', { teamId: 'team-01', member: 'reviewer' });
  assert.equal(inbox.messages.length, 2);
  const artifactPath = join(h.workspace, 'model.step');
  await writeFile(artifactPath, 'ISO-10303-21;');
  const artifact = await h.call('engine_team_artifact', { teamId: 'team-01', action: 'register', from: 'cad', name: 'model', path: 'model.step' });
  assert.equal(artifact.sha256.length, 64);
  const listed = await h.call('engine_team_artifact', { teamId: 'team-01', action: 'list' });
  assert.equal(listed.artifacts[0].name, 'model');
  await Promise.all(Array.from({ length: 10 }, (_, index) => h.call('engine_team_send', {
    teamId: 'team-01', from: 'reviewer', to: 'cad', subject: `Finding ${index}`, body: `Issue ${index}`,
  })));
  const status = await h.call('engine_team_status', { teamId: 'team-01' });
  assert.equal(status.messages, 12);
});

test('workspace memory persists searchable records across tool invocations', async (t) => {
  const h = await harness();
  t.after(h.cleanup);
  await h.call('engine_memory_write', { memoryId: 'project-units', title: 'Project units', content: 'Confirmed units are millimetres and newtons.', tags: ['units', 'cad'] });
  const found = await h.call('engine_memory_search', { query: 'millimetres' });
  assert.equal(found.total, 1);
  const full = await h.call('engine_memory_read', { memoryId: 'project-units' });
  assert.match(full.content, /newtons/);
  const onDisk = JSON.parse(await readFile(join(h.workspace, '.dsh-engine-mode', 'memory', 'project-units.json'), 'utf8'));
  assert.equal(onDisk.id, 'project-units');
  await assert.rejects(h.call('engine_memory_write', { memoryId: '../escape', title: 'bad', content: 'bad' }), /memoryId/);
});

test('native Git mutations require explicit approval and safe paths', async (t) => {
  const h = await harness();
  t.after(h.cleanup);
  await assert.rejects(h.call('engine_git', { action: 'init' }), /approve=true/);
  await assert.rejects(h.call('engine_git', { action: 'checkpoint', approve: true, message: 'test', files: ['../secret'] }), /Unsafe checkpoint path/);
});

test('native data refs link teams, memory, reviews, profiles, and git checkpoints', async (t) => {
  const h = await harness();
  const profileHome = await mkdtemp(join(tmpdir(), 'engine-profile-home-'));
  const previousHome = process.env.DSH_HOME;
  process.env.DSH_HOME = profileHome;
  t.after(async () => {
    if (previousHome === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = previousHome;
    await rm(profileHome, { recursive: true, force: true });
    await h.cleanup();
  });
  await h.call('engine_team_create', { teamId: 'team-01', title: 'Linked team', members: ['cad', 'reviewer'] });
  await writeFile(join(h.workspace, 'model.step'), 'ISO-10303-21;');
  const artifact = await h.call('engine_team_artifact', { teamId: 'team-01', action: 'register', from: 'cad', name: 'model', path: 'model.step', refs: ['memory:project-units'] });
  assert.equal(artifact.ref, 'artifact:team-01/model');
  assert.deepEqual(artifact.refs, ['memory:project-units']);
  const memory = await h.call('engine_memory_write', { memoryId: 'project-units', title: 'Project units', content: 'Confirmed units are millimetres and newtons.', tags: ['units'], refs: ['artifact:team-01/model'] });
  assert.equal(memory.ref, 'memory:project-units');
  assert.deepEqual(memory.refs, ['artifact:team-01/model']);
  const message = await h.call('engine_team_send', { teamId: 'team-01', from: 'cad', to: 'reviewer', subject: 'Model ready', refs: ['artifact:team-01/model', 'memory:project-units'] });
  assert.equal(message.body, '');
  assert.deepEqual(message.refs, ['artifact:team-01/model', 'memory:project-units']);
  const inbox = await h.call('engine_team_inbox', { teamId: 'team-01', member: 'reviewer' });
  assert.deepEqual(inbox.messages[0].refs, message.refs);
  const found = await h.call('engine_memory_search', { query: 'millimetres' });
  assert.equal(found.results.length, 1);
  assert.equal(found.results[0].ref, 'memory:project-units');
  assert.equal('content' in found.results[0], false);
  assert.match(found.results[0].snippet, /millimetres/);
  const foundFull = await h.call('engine_memory_search', { query: 'millimetres', detail: 'full' });
  assert.match(foundFull.results[0].content, /newtons/);
  await mkdir(join(h.workspace, '.dsh-engine-mode', 'review'), { recursive: true });
  await writeFile(join(h.workspace, '.dsh-engine-mode', 'review', 'task-01.json'), JSON.stringify({
    enabled: true, status: 'approved', spec: { path: 'spec.md', sha256: 'a'.repeat(64) },
    roles: ['academic'], rounds: [{ round: 1 }],
    candidate: { path: 'deliverable.docx', sha256: 'b'.repeat(64) },
    approved: { path: 'deliverable.docx', sha256: 'b'.repeat(64) },
  }));
  await writeJsonAtomic(profilePath('style', 'sty-test-abc'), { schemaVersion: 1, name: 'Test style', metrics: { characters: 42 } });
  await writeJsonAtomic(catalogPath('style'), { version: 1, entries: [{ id: 'sty-test-abc', name: 'Test style', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', sourceName: 'sample.txt', sourceFile: 'sty-test-abc.txt', summary: { characters: 42 } }] });
  const refs = await h.call('engine_ref', { refs: ['memory:project-units', 'artifact:team-01/model', 'team:team-01', 'review:task-01', 'profile:style:sty-test-abc'], detail: 'summary' });
  const byRef = Object.fromEntries(refs.results.map((item) => [item.ref, item]));
  assert.equal(byRef['memory:project-units'].bytes > 0, true);
  assert.equal(byRef['artifact:team-01/model'].sha256.length, 64);
  assert.equal(byRef['team:team-01'].messages, 1);
  assert.equal(byRef['review:task-01'].status, 'approved');
  assert.equal(byRef['review:task-01'].rounds, 1);
  assert.equal(byRef['profile:style:sty-test-abc'].name, 'Test style');
  assert.match(byRef['profile:style:sty-test-abc'].profilePath, /sty-test-abc\.json$/);
  const full = await h.call('engine_ref', { refs: ['memory:project-units'], detail: 'full' });
  assert.match(full.results[0].content, /newtons/);
  await h.call('engine_git', { action: 'init', approve: true });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: h.workspace });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: h.workspace });
  const commit = await h.call('engine_git', { action: 'checkpoint', approve: true, message: 'linked artifacts', refs: ['artifact:team-01/model'] });
  assert.match(commit.stdout, /linked artifacts/);
  await assert.rejects(h.call('engine_git', { action: 'checkpoint', approve: true, message: 'bad ref', refs: ['memory:project-units'] }), /only accept artifact refs/);
});
