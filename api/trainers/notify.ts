/* Telling a member what just happened between them and a trainer or a gym: a line in their inbox
 * (the in-app notice on Home and in Trainer & gym) and a push notification to their devices
 * (push-copy.ts, the frontend's words). A connection made or
 * changed always says so: on a hijacked account it is how the owner finds out (design 8.4). */
import { TRAINER_COPY } from './push-copy.ts';
import { errMessage } from '../narrow.ts';
import type { ActorIn, InboxIn, InboxItem } from '../share-log.ts';

export type TrainerPush = { title: string; body: string; tag: string; url: string };

const fill = (s: unknown, names: readonly unknown[]) => String(s || '').replace(/\{(\d)\}/g, (_, i: string) => String(names[+i] ?? ''));

/** The push payload for one notice kind ('connected', 'scopes', 'joined', 'change', 'suggest', 'comment', 'offer'). */
const isKind = (k: unknown): k is keyof typeof TRAINER_COPY => typeof k === 'string' && Object.hasOwn(TRAINER_COPY, k);
export function trainerPush(kind: unknown, names: readonly unknown[] = [], body: unknown = null): TrainerPush | null {
  if (!isKind(kind)) return null;
  const c = TRAINER_COPY[kind];
  if (!c) return null;
  const text = body != null && body !== '' ? String(body).slice(0, 180) : fill(c.body, names);
  return { title: fill(c.title, names), body: text, tag: 'trainer-' + kind, url: '#/settings/trainer' };
}

export function createNotify({ log, sendPush = () => {} }: { log: { addInbox(uid: string, item: InboxIn): InboxItem }; sendPush?: (uid: string, p: TrainerPush) => unknown }) {
  const push = (uid: string, kind: string, names: readonly unknown[], body?: unknown) => {
    const p = trainerPush(kind, names, body);
    if (!p) return;
    // Never awaited: a push service that is slow or down does not hold up the request.
    try { Promise.resolve(sendPush(uid, p)).catch(e => console.error('trainer push', errMessage(e))); } catch (e) { console.error('trainer push', errMessage(e)); }
  };
  return {
    push,
    /** An inbox notice and its push. `from` is who it is about ({ kind, id, name }). */
    notice(uid: string, kind: string, { from = null, names = [], grantId = null, extra = null }: { from?: ActorIn | null; names?: readonly unknown[]; grantId?: string | null; extra?: Record<string, unknown> | null } = {}) {
      const row = log.addInbox(uid, { kind: 'notice', notice: kind, names: names.map(n => String(n || '').slice(0, 60)), ...(from ? { from } : {}), ...(grantId ? { grantId } : {}), ...(extra || {}) });
      push(uid, kind, names);
      return row;
    }
  };
}
