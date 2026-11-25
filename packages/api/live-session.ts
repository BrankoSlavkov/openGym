// The workout running right now, shared between a profile's devices (fork feature).
//
// The profile document (PUT /api/data) leaves `active` out on purpose: a running session was
// meant to belong to the device running it. Here it gets a store of its own, so a workout started
// on the phone shows up on the laptop and can be carried on there.
//
// One small document per profile: { active, unit, at }. `at` is the writer's stamp.
// A device always stamps above the last copy it saw (frontend lib/live-session.js stampAfter), so
// a clock that runs behind still wins with the edit made last. The newest stamp wins: a write
// with a stamp no newer than the stored one is refused with 409 and the stored copy, which the
// device then takes. `active: null` is a finished or discarded workout, and is kept like any other
// copy so the other devices close theirs.
import type { Documents } from './db/documents.ts';
import fs from 'node:fs';
import path from 'node:path';
import { atomicWrite } from './durable.ts';

// A stamp far in the future would win every write until that time, so anything past a day ahead
// of the server's clock is refused.
const MAX_AHEAD_MS = 24 * 60 * 60 * 1000;

import type { JsonFn, ReadBodyFn, ReadSessionFn, Req, Res } from './http-types.ts';

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
type LiveCopy = { active: Record<string, unknown> | null; unit: 'kg' | 'lb'; at: number };

export function liveStore(dataDir: string, documents?: Documents) {
  const file = (uid: string) => path.join(dataDir, 'live-' + String(uid).replace(/[^a-zA-Z0-9_-]/g, '') + '.json');
  const read = (uid: string): LiveCopy => {
    try {
      const doc = documents ? documents.read('live', uid) : JSON.parse(fs.readFileSync(file(uid), 'utf8'));
      if (isMap(doc)) return { active: isMap(doc.active) ? doc.active : null, unit: doc.unit === 'lb' ? 'lb' : 'kg', at: Number(doc.at) || 0 };
    } catch { /* none yet, or unreadable: as if none */ }
    return { active: null, unit: 'kg', at: 0 };
  };
  // { status, body } for a PUT. Synchronous from read to rename, so two writes cannot interleave.
  const write = (uid: string, body: Record<string, unknown>, now = Date.now()) => {
    const at = Number(body?.at);
    if (!Number.isFinite(at) || at <= 0) return { status: 400, body: { error: 'at must be a positive number' } };
    if (at > now + MAX_AHEAD_MS) return { status: 400, body: { error: 'at is too far in the future' } };
    const raw = body.active;
    let active: Record<string, unknown> | null;
    if (raw === null) active = null;
    else if (isMap(raw) && Array.isArray(raw.entries)) active = raw;
    else return { status: 400, body: { error: 'active must be a workout with entries, or null' } };
    const cur = read(uid);
    if (at <= cur.at) return { status: 409, body: cur };
    const next: LiveCopy = { active, unit: body.unit === 'lb' ? 'lb' : 'kg', at };
    if (documents) documents.write('live', uid, next);
    else atomicWrite(file(uid), JSON.stringify(next), 0o600);
    return { status: 200, body: { at } };
  };
  const removeUser = (uid: string) => { if (documents) return documents.remove('live', uid); try { fs.unlinkSync(file(uid)); } catch { /* none */ } };
  return { read, write, removeUser, file };
}

// The two routes, wired to server.js's own session and body helpers.
export function liveSessionRoutes(store: ReturnType<typeof liveStore>, { readSession, json, readBody }: { readSession: ReadSessionFn; json: JsonFn; readBody: ReadBodyFn }) {
  return {
    'GET /api/live': async (req: Req, res: Res) => {
      const user = readSession(req);
      if (!user) return json(res, 401, { error: 'not signed in' });
      json(res, 200, store.read(user.id));
    },
    'PUT /api/live': async (req: Req, res: Res) => {
      const user = readSession(req);
      if (!user) return json(res, 401, { error: 'not signed in' });
      const body = await readBody(req);
      if (readSession(req) !== user) return json(res, 401, { error: 'not signed in' });
      const { status, body: out } = store.write(user.id, body);
      json(res, status, out);
    },
  };
}
