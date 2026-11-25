import fs from 'node:fs';
import path from 'node:path';
import type { DocumentKind } from './documents.ts';
import { errCode, isRecord } from '../narrow.ts';

function names(dir: string) {
  try { return fs.readdirSync(dir).sort(); }
  catch (e) { if (errCode(e) === 'ENOENT') return []; throw e; }
}

function read(file: string) {
  try { return fs.readFileSync(file, 'utf8'); }
  catch (e) { if (errCode(e) === 'ENOENT') return null; throw e; }
}

// If either copy exists, require a readable document before marking the import complete.
function readObject(file: string, backup = false) {
  for (const candidate of backup ? [file, file + '.bak'] : [file]) {
    const raw = read(candidate);
    if (raw === null) continue;
    try {
      const data: unknown = JSON.parse(raw);
      if (isRecord(data)) return { data, bytes: Buffer.byteLength(raw) };
    } catch { /* try the previous durable copy */ }
  }
  if (fs.existsSync(file) || (backup && fs.existsSync(file + '.bak'))) {
    throw new Error(`Cannot import ${file}. Restore its JSON from a backup and restart openGym.`);
  }
  return null;
}

export function* legacyProfiles(dir: string) {
  for (const file of names(dir)) {
    const id = /^state-([a-zA-Z0-9_-]+)\.json$/.exec(file)?.[1];
    if (!id) continue;
    const row = readObject(path.join(dir, file));
    if (row) yield { id, ...row };
  }
}

export function* legacyDocuments(dir: string) {
  function* doc(kind: DocumentKind, id: string, file: string, backup = false) {
    const row = readObject(path.join(dir, file), backup);
    if (row) yield { kind, id, data: row.data };
  }

  yield* doc('accounts', '', 'db.json', true);
  yield* doc('organization', '', 'org.json', true);
  yield* doc('library', '', 'shared/items.json', true);
  yield* doc('library-blocklist', '', 'shared/blocklist.json', true);
  yield* doc('coach-settings', '', 'coach.json');

  for (const file of names(dir)) {
    const live = /^live-([a-zA-Z0-9_-]+)\.json$/.exec(file)?.[1];
    if (live) yield* doc('live', live, file);
    const auth = /^coach-auth-([a-zA-Z0-9_-]+)\.json$/.exec(file)?.[1];
    if (auth) yield* doc('coach-auth', auth, file);
  }
  for (const [subdir, kind] of [['share', 'sharing'], ['coach', 'coach-user']] as const) {
    for (const file of names(path.join(dir, subdir))) {
      const id = /^([a-zA-Z0-9_-]+)\.json$/.exec(file)?.[1];
      if (id) yield* doc(kind, id, path.join(subdir, file));
    }
  }
  for (const id of names(path.join(dir, 'uploads'))) {
    if (/^[a-zA-Z0-9_-]+$/.test(id) && fs.statSync(path.join(dir, 'uploads', id)).isDirectory()) yield* doc('media-gc', id, path.join('uploads', id, '.gc.json'));
  }

  for (const line of (read(path.join(dir, 'audit.log')) ?? '').split('\n')) {
    let data: unknown;
    try { data = JSON.parse(line); } catch { continue; } // The legacy reader also skips torn lines.
    if (isRecord(data) && data.id && data.ev) yield { kind: 'audit', id: String(data.id), data };
  }
}
