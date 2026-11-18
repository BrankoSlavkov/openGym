/* Where a copied item came from: the `origin` field a routine, exercise or sound carries once a
 * trainer assigned it or it was taken from the shared library. One shape for both features
 * (trainer design 4.4, library design 2.2), cleaned the same way wherever it is written:
 *
 *   origin: { kind: 'trainer'|'library', id, sourceId, version, by, at, server? }
 *     id        the trainer's profile id, or the library item id ('s_…')
 *     sourceId  the original's id on the other side (the trainer's routine), when there is one
 *     version   the original's version at the time of copying
 *     by        the name to credit, a snapshot taken when copied (never looked up again)
 *     at        when it was copied (ms)
 *     server    the instance's ORIGIN, so a copy keeps saying where it came from after a move */

import { isRecord } from './narrow.ts';

const KINDS = new Set(['trainer', 'library']);
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, '').slice(0, n) : '');

export type Origin = { kind: string; id: string; by: string; at: number; sourceId?: string; version?: number; server?: string };
export function cleanOrigin(input: unknown): Origin | null {
  if (!isRecord(input) || typeof input.kind !== 'string' || !KINDS.has(input.kind)) return null;
  const o = input, kind = input.kind;
  const id = str(o.id, 64);
  if (!id) return null;
  const out: Origin = { kind, id, by: str(o.by, 60), at: typeof o.at === 'number' && Number.isFinite(o.at) && o.at > 0 ? Math.floor(o.at) : 0 };
  const sourceId = str(o.sourceId, 64);
  if (sourceId) out.sourceId = sourceId;
  if (typeof o.version === 'number' && Number.isInteger(o.version) && o.version > 0) out.version = o.version;
  const server = str(o.server, 200);
  if (/^https?:\/\/[^\s/]+/i.test(server)) out.server = server;
  return out;
}

/** The origin a copy gets when it is made: `by` and `at` are frozen here. */
export const originFor = ({ kind, id, sourceId, version, by, server, now = Date.now() }: { kind?: unknown; id?: unknown; sourceId?: unknown; version?: unknown; by?: unknown; server?: unknown; now?: number }) =>
  cleanOrigin({ kind, id, sourceId, version, by, at: now, server });
