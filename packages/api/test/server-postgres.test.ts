import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { createToken } from '../tokens.ts';
import { boundPort } from './helpers.ts';

const adminUrl = process.env.TEST_DATABASE_URL;
const apiDir = fileURLToPath(new URL('../', import.meta.url));
const origin = 'http://localhost:8080';

test('PostgreSQL import, conditional sync, durable mutations and restart', { skip: !adminUrl, timeout: 45000 }, async t => {
  assert.ok(adminUrl);
  const database = 'opengym_test_' + randomBytes(8).toString('hex');
  const admin = postgres(adminUrl, { max: 1 });
  await admin`create database ${admin(database)}`;
  const url = new URL(adminUrl);
  url.pathname = '/' + database;
  const sql = postgres(url.toString(), { max: 1 });
  const dir = mkdtempSync(join(tmpdir(), 'opengym-postgres-'));
  const processes = new Set<ReturnType<typeof start>>();
  t.after(async () => {
    try {
      for (const proc of processes) proc.stop();
      await Promise.all([...processes].map(proc => proc.exit));
      await sql.end();
      await admin`drop database ${admin(database)} with (force)`;
    } finally {
      await admin.end();
      rmSync(dir, { recursive: true, force: true });
    }
  });
  function start() {
    const child = spawn(process.execPath, ['server.ts'], {
      cwd: apiDir, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, DATABASE_URL: url.toString(), DATA_DIR: dir, PORT: '0', ORIGIN: origin, RP_ID: 'localhost', MCP: 'on', TRAINERS: 'on' },
    });
    let log = '';
    child.stderr.on('data', chunk => { log += chunk; });
    child.stdout.on('data', chunk => { log += chunk; });
    const exit = new Promise(resolve => child.once('exit', resolve));
    const running = {
      exit, log: () => log, stop: () => child.kill('SIGKILL'),
      async ready() {
        const port = await boundPort(child, () => log);
        return 'http://127.0.0.1:' + port;
      },
    };
    processes.add(running);
    return running;
  }

  const secret = randomBytes(32).toString('hex');
  const owner = { id: 'u_owner', name: 'Owner', admin: true, owner: true };
  const member = { id: 'u_member', name: 'Member' };
  const accounts = { users: [owner, member], creds: [], subs: [], invites: [], apiTokens: [] };
  const { token } = createToken(accounts, owner, { name: 'From legacy', scopes: { workouts: 'apply' } });
  const now = Date.now();
  const existing = { _rev: 9, _wid: 'legacy', routines: [], workouts: [{ id: 'w1', d: '2026-10-01', note: 'unicode\u0000\uD800' }] };
  const legacy = new Map([
    ['db.json.bak', JSON.stringify(accounts)],
    ['db.json', '{'],
    ['state-u_owner.json', JSON.stringify(existing)],
    ['state-u_member.json', '{'],
    ['live-u_owner.json', JSON.stringify({ at: now, active: { entries: [] }, unit: 'lb' })],
    ['org.json', JSON.stringify({
      v: 1,
      trainers: [{ userId: owner.id, since: now }],
      grants: [{
        id: 'g_imported', kind: 'trainer', memberId: member.id, granteeId: owner.id,
        status: 'active', scopes: { bodyweight: 'apply' }, created: now,
      }],
    })],
    ['share/u_member.json', JSON.stringify({ v: 1, log: [], inbox: [], undo: [] })],
    ['shared/items.json', JSON.stringify({ v: 1, items: [] })],
    ['shared/blocklist.json', JSON.stringify({ v: 1, hashes: {} })],
    ['coach.json', JSON.stringify({ enabled: false })],
    ['coach/u_member.json', JSON.stringify({ daily: null, current: null, pending: null, history: [] })],
    ['coach-auth-u_member.json', JSON.stringify({})],
    ['uploads/u_member/.gc.json', JSON.stringify({})],
    ['audit.log', JSON.stringify({ id: 1, ts: now, ev: 'legacy.event', ok: true }) + '\n{\n'],
  ]);
  writeFileSync(join(dir, 'secret'), secret);
  for (const [file, data] of legacy) {
    const dest = join(dir, file);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, data);
  }

  const corrupt = start();
  assert.equal(await corrupt.exit, 1);
  assert.match(corrupt.log(), /Cannot import .*state-u_member/);
  assert.equal((await sql`select count(*)::int as n from opengym_documents`)[0]?.n, 0);
  assert.equal((await sql`select count(*)::int as n from opengym_imports`)[0]?.n, 0);

  const memberState = JSON.stringify({ _rev: 5, routines: [], workouts: [] });
  writeFileSync(join(dir, 'state-u_member.json'), memberState);
  legacy.set('state-u_member.json', memberState);
  let running = start();
  let base = await running.ready();

  const duplicate = start();
  assert.equal(await duplicate.exit, 1);
  assert.match(duplicate.log(), /Another openGym API/);

  async function request(path: string, opts: { method?: string; body?: unknown; uid?: string; token?: string } = {}) {
    const payload = `${opts.uid ?? owner.id}:${Date.now() + 86400000}:0`;
    const session = createHmac('sha256', secret).update(payload).digest('base64url');
    const res = await fetch(base + '/api/' + path, {
      method: opts.method ?? 'GET',
      headers: {
        ...(opts.token ? { Authorization: 'Bearer ' + opts.token } : { Cookie: `gymsid=${payload}.${session}` }),
        Origin: origin,
        'Content-Type': 'application/json',
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    return { status: res.status, body: await res.json() };
  }
  assert.equal((await request('health')).status, 200);
  assert.deepEqual((await request('data')).body, { state: existing, rev: 9 });
  assert.deepEqual((await request('token/data/rev', { token })).body, { rev: 9, wid: 'legacy' });
  assert.equal((await request('live')).body.unit, 'lb');
  const importedKinds = await sql`select distinct kind from opengym_documents order by kind`;
  assert.deepEqual(importedKinds.map(r => r.kind), [
    'accounts', 'audit', 'coach-auth', 'coach-settings', 'coach-user', 'library', 'library-blocklist',
    'live', 'media-gc', 'organization', 'sharing',
  ]);

  const writes = await Promise.all(['a', 'b'].map(id => request('data', {
    method: 'PUT',
    body: { baseRev: 9, baseWid: 'legacy', stamped: true, state: { ...existing, workouts: [...existing.workouts, { id, d: '2026-10-02' }] } },
  })));
  assert.deepEqual(writes.map(w => w.status).sort(), [200, 409]);
  const revision = (await request('data/rev')).body;
  assert.equal(revision.rev, 10);
  assert.notEqual(revision.wid, 'legacy');
  assert.equal((await request('live', { method: 'PUT', body: { at: now + 1, unit: 'kg', active: null } })).status, 200);

  const date = new Date(now).toISOString().slice(0, 10);
  const edit = await request('trainer/ops', {
    method: 'POST', body: { memberId: member.id, ops: [{ op: 'bodyweight.put', d: date, w: 72 }] },
  });
  assert.equal(edit.status, 200, JSON.stringify(edit.body));
  assert.ok(edit.body.undoId);
  const trained = await request('data', { uid: member.id });
  assert.equal(trained.body.rev, 6);
  assert.equal(trained.body.state.bodyweight[0].w, 72);
  const inbox = await request('sharing/inbox', { uid: member.id });
  assert.equal(inbox.body.undo[0].id, edit.body.undoId);

  const invite = await request('admin/invites/new', { method: 'POST', body: { note: 'persistent' } });
  assert.equal(invite.status, 200);
  assert.equal((await request('admin/user/delete', { method: 'POST', body: { id: member.id } })).status, 200);
  assert.equal((await sql`select id from opengym_profiles where id = ${member.id}`).length, 0);
  assert.equal((await sql`select id from opengym_documents where id = ${member.id}`).length, 0);
  for (const [file, contents] of legacy) {
    // Removal of the account also removes its upload directory and obsolete GC metadata.
    if (file.startsWith('uploads/')) continue;
    assert.equal(readFileSync(join(dir, file), 'utf8'), contents, file);
  }

  running.stop();
  await running.exit;
  running = start();
  base = await running.ready();
  assert.deepEqual((await request('data/rev')).body, revision);
  assert.equal((await request('live')).body.active, null);
  assert.equal((await request('admin/invites')).body.invites[0].note, 'persistent');
  assert.equal((await request('data', { uid: member.id })).status, 401);
  assert.equal((await sql`select count(*)::int as n from opengym_imports`)[0]?.n, 1);

  // A commit failure cannot be acknowledged. Restart loads the previous durable live session.
  await sql`alter table opengym_documents add constraint fail_live_write check (kind <> 'live') not valid`;
  const refused = await request('live', { method: 'PUT', body: { at: now + 2, unit: 'lb', active: null } });
  assert.equal(refused.status, 503);
  assert.equal(await running.exit, 1);
  await sql`alter table opengym_documents drop constraint fail_live_write`;
  running = start();
  base = await running.ready();
  assert.equal((await request('live')).body.at, now + 1);
});
