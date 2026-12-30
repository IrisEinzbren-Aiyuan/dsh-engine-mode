import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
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

test('native data refs link teams, memory, reviews, and git checkpoints', async (t) => {
  const h = await harness();
  t.after(h.cleanup);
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
  const refs = await h.call('engine_ref', { refs: ['memory:project-units', 'artifact:team-01/model', 'team:team-01', 'review:task-01'], detail: 'summary' });
  const byRef = Object.fromEntries(refs.results.map((item) => [item.ref, item]));
  assert.equal(byRef['memory:project-units'].bytes > 0, true);
  assert.equal(byRef['artifact:team-01/model'].sha256.length, 64);
  assert.equal(byRef['team:team-01'].messages, 1);
  assert.equal(byRef['review:task-01'].status, 'approved');
  assert.equal(byRef['review:task-01'].rounds, 1);
  const full = await h.call('engine_ref', { refs: ['memory:project-units'], detail: 'full' });
  assert.match(full.results[0].content, /newtons/);
  // A removed profile ref is now unsupported.
  const missing = await h.call('engine_ref', { refs: ['profile:style:sty-test-abc'], detail: 'summary' });
  assert.match(missing.results[0].error, /Unsupported ref/);
  await h.call('engine_git', { action: 'init', approve: true });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: h.workspace });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: h.workspace });
  const commit = await h.call('engine_git', { action: 'checkpoint', approve: true, message: 'linked artifacts', refs: ['artifact:team-01/model'] });
  assert.match(commit.stdout, /linked artifacts/);
  await assert.rejects(h.call('engine_git', { action: 'checkpoint', approve: true, message: 'bad ref', refs: ['memory:project-units'] }), /only accept artifact refs/);
});

test('engine-mode injects template folder guidance with detected templates', async (t) => {
  const home = await mkdtemp(join(tmpdir(), 'engine-mode-folder-home-'));
  const folder = await mkdtemp(join(tmpdir(), 'engine-mode-templates-'));
  await writeFile(join(folder, '学校论文模板.docx'), 'x');
  await mkdir(join(home, 'engine-mode'), { recursive: true });
  await writeFile(join(home, 'engine-mode', 'config.json'), JSON.stringify({ version: 1, intentGuard: true, reviewLoop: false, customInstructions: '', templateFolder: folder }));
  const previous = process.env.DSH_HOME;
  process.env.DSH_HOME = home;
  const h = await harness();
  t.after(async () => {
    if (previous === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = previous;
    await rm(home, { recursive: true, force: true });
    await rm(folder, { recursive: true, force: true });
    await h.cleanup();
  });
  const section = h.sections.find((item) => item.name === 'dsh-engine-mode.customization');
  assert.ok(section, 'customization section missing');
  assert.match(section.text, /模板文件夹/);
  assert.ok(section.text.includes(folder));
  assert.match(section.text, /学校论文模板\.docx/);
  assert.match(section.text, /严禁修改|禁止修改/);
});

test('workspace squad member pool enforces reuse, standby and no-new-when-usable', async (t) => {
  const h = await harness();
  t.after(h.cleanup);
  // Empty pool at first.
  let list = await h.call('engine_member_list', {});
  assert.equal(list.hasUsable, false);
  // Propose + apply new members when there are none usable.
  const prop = await h.call('engine_member_propose', { taskId: 'task-1', candidates: [{ name: 'cad', role: '建模' }, { name: 'reviewer', role: '审查' }] });
  assert.equal(prop.requiresUserApproval, true);
  assert.equal(prop.candidates.length, 2);
  const applied = await h.call('engine_member_apply', { taskId: 'task-1', members: [{ name: 'cad', role: '建模' }, { name: 'reviewer', role: '审查' }] });
  assert.equal(applied.added.length, 2);
  assert.equal(applied.usable, 2);
  // Team must be built from pool members.
  await h.call('engine_team_create', { teamId: 't-1', title: 'T', members: ['cad', 'reviewer'] });
  await assert.rejects(() => h.call('engine_team_create', { teamId: 't-2', title: 'T2', members: ['stranger'] }), /不在可用成员池/);
  // When usable members exist, new members are forbidden.
  await assert.rejects(() => h.call('engine_member_propose', { candidates: [{ name: 'writer' }] }), /已有可用小队成员/);
  await assert.rejects(() => h.call('engine_member_apply', { members: [{ name: 'writer' }] }), /已有可用小队成员/);
  // Standby keeps the member in the pool.
  const st = await h.call('engine_member_status', { names: ['reviewer'], status: 'standby' });
  assert.equal(st.updated[0].status, 'standby');
  list = await h.call('engine_member_list', {});
  assert.equal(list.hasUsable, true);
  // Releasing all frees the pool for new members again.
  await h.call('engine_member_status', { names: ['cad', 'reviewer'], status: 'released' });
  list = await h.call('engine_member_list', {});
  assert.equal(list.hasUsable, false);
  const applied2 = await h.call('engine_member_apply', { members: [{ name: 'writer', role: '写作' }] });
  assert.equal(applied2.added.length, 1);
});

test('native team contract, ping, status roster/unsatisfied, inbox since', async (t) => {
  const h = await harness();
  t.after(h.cleanup);
  await h.call('engine_team_create', { teamId: 'c-1', title: 'C', members: ['cad', 'reviewer'] });
  const def = await h.call('engine_team_contract', { teamId: 'c-1', action: 'define', criteria: [
    { id: 'C1', metric: 'mass', expected: 10, tolerance: 0.5, source: 'solidworks' },
    { id: 'C2', metric: 'pages', expected: 5, tolerance: 0, source: 'pdf' },
  ] });
  assert.equal(def.criteria.length, 2);
  assert.deepEqual(def.unsatisfied, ['C1', 'C2']);
  assert.equal(def.allSatisfied, false);
  const sat = await h.call('engine_team_contract', { teamId: 'c-1', action: 'satisfy', id: 'C1', actual: 10.2, evidence: 'model.step#mass', by: 'reviewer' });
  assert.equal(sat.criterion.satisfied, true);
  const ping = await h.call('engine_team_ping', { teamId: 'c-1', member: 'cad', stage: 'modeling' });
  assert.equal(ping.stage, 'modeling');
  const status = await h.call('engine_team_status', { teamId: 'c-1' });
  assert.ok(Array.isArray(status.roster));
  assert.deepEqual(status.unsatisfied, ['C2']);
  assert.equal(status.contracts.satisfied, 1);
  const inbox1 = await h.call('engine_team_inbox', { teamId: 'c-1', member: 'reviewer' });
  const since = inbox1.messages.length ? inbox1.messages[inbox1.messages.length - 1].at : '1970-01-01T00:00:00.000Z';
  await h.call('engine_team_send', { teamId: 'c-1', from: 'cad', to: 'reviewer', subject: 'next', body: 'x' });
  const inbox2 = await h.call('engine_team_inbox', { teamId: 'c-1', member: 'reviewer', since });
  assert.ok(inbox2.messages.length >= 1);
});

test('native member_apply override allows new members despite usable pool', async (t) => {
  const h = await harness();
  t.after(h.cleanup);
  await h.call('engine_member_apply', { members: [{ name: 'cad', role: '建模' }] });
  await assert.rejects(() => h.call('engine_member_apply', { members: [{ name: 'writer' }] }), /已有可用小队成员/);
  const applied = await h.call('engine_member_apply', { members: [{ name: 'writer', role: '写作' }], override: true, reason: '角色不匹配' });
  assert.equal(applied.added[0].name, 'writer');
});

