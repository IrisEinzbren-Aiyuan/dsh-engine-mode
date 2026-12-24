import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { applyNative } from '../lib/native.mjs';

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
