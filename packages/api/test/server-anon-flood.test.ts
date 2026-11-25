/* The routes anyone can call without a session (passkey sign-in and sign-up) used to answer a
   flood of junk with a 400 and an audit row each, never a 429: a few thousand requests pushed
   every other row out of the AUDIT_MAX-capped log in seconds. Real server.js in a child. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { boundPort, softPasskey } from './helpers.ts';
import type { AuditRow } from '../server-types.ts';
import type { TestContext } from 'node:test';

const KEY = softPasskey();

const API = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SECRET = crypto.randomBytes(32).toString('hex');

function mintSession(uid: string) {
  const payload = `${uid}:${Date.now() + 86400000}:0`;
  return payload + '.' + crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
}
const cookie = { Cookie: `gymsid=${mintSession('u_test_1')}` };

async function startServer(t: TestContext) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-flood-'));
  fs.writeFileSync(path.join(dataDir, 'secret'), SECRET, { mode: 0o600 });
  fs.writeFileSync(path.join(dataDir, 'db.json'), JSON.stringify({
    users: [{ id: 'u_test_1', name: 'One', created: new Date().toISOString() }], creds: [KEY.row('u_test_1')], subs: [], invites: []
  }));
  const child = spawn(process.execPath, ['test/file-server.ts'], {
    cwd: API, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, PORT: '0', DATA_DIR: dataDir, ORIGIN: 'http://localhost:8080', RP_ID: 'localhost', AUDIT_LOG: '1' }
  });
  const h = { port: 0, api: '', dataDir, log: '' };
  child.stdout.on('data', d => h.log += d);
  child.stderr.on('data', d => h.log += d);
  t.after(() => { child.kill('SIGKILL'); fs.rmSync(dataDir, { recursive: true, force: true }); });
  h.port = await boundPort(child, () => h.log);
  h.api = `http://127.0.0.1:${h.port}`;
  const post = (p: string, body?: unknown, headers = {}) => fetch(`${h.api}${p}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body || {})
  });
  const audit = (): AuditRow[] => {
    let text = '';
    try { text = fs.readFileSync(path.join(dataDir, 'audit.log'), 'utf8'); } catch { /* none yet */ }
    return text.split('\n').filter(Boolean).map(l => JSON.parse(l));
  };
  return Object.assign(h, { post, audit });
}
type H = Awaited<ReturnType<typeof startServer>>;

test('junk passkey sign-ins and sign-ups are answered but not each written to the audit log', async t => {
  const h = await startServer(t);
  for (let i = 0; i < 25; i++) {
    assert.equal((await h.post('/api/login/verify', { cid: 'junk' + i, credential: { id: 'x' } })).status, 400);
    assert.equal((await h.post('/api/register/verify', { cid: 'junk' + i })).status, 400);
  }
  // A valid challenge with an unknown passkey is the other cheap miss.
  for (let i = 0; i < 15; i++) {
    const { cid } = await (await h.post('/api/login/options')).json();
    assert.equal((await h.post('/api/login/verify', { cid, credential: { id: 'nobody' + i } })).status, 404);
  }
  const rows = h.audit();
  assert.equal(rows.filter(r => r.ev === 'auth.login.fail').length, 10);
  assert.equal(rows.filter(r => r.ev === 'auth.register.fail').length, 10);
});
