// The check-in reminder's web push (frontend/src/lib/checkin-reminder.ts): which days owe one, read
// from the profile the way the phone reads it. A hand copy of the frontend's dueKeys and dueKind,
// since the api image has no frontend: change both together (test/checkin-reminder.test.js runs the
// same cases as frontend/src/lib/checkin-reminder.test.ts). The words are generated into
// checkin-copy.js from the frontend's packs (scripts/build-checkin-copy.mjs).
import { CHECKIN_COPY } from './checkin-copy.ts';

export const DEFAULT_TIME = '07:30';
export const EVERY_MAX = 90;
export const OVERDUE_EVERY = 3;
const BP_KEY = 'pair:bp';
const MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
type Profile = Record<string, unknown> | null | undefined;
export type CheckinItem = { every: number; since?: string };
/** A list of the profile's, read as rows (anything but an object reads as an empty one). */
const rows = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(x => (isMap(x) ? x : {})) : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const dayNum = (iso: string) => Math.round(new Date(iso + 'T12:00:00Z').getTime() / 86400000);
const num = (v: unknown) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);

/** The settings with defaults: { on, time, tz?, items }. */
export function reminderOf(S: Profile) {
  const r = isMap(S?.checkinReminder) ? S.checkinReminder : {};
  const items: Record<string, CheckinItem> = {};
  for (const [k, raw] of Object.entries(isMap(r.items) ? r.items : {})) {
    const v = isMap(raw) ? raw : {};
    const every = Math.round(Number(v.every));
    if (!k || !(every >= 1)) continue;
    const since = v.since;
    items[k] = { every: Math.min(EVERY_MAX, every), ...(typeof since === 'string' && ISO.test(since) ? { since } : {}) };
  }
  return { on: r.on === true, time: typeof r.time === 'string' && TIME.test(r.time) ? r.time : DEFAULT_TIME, ...(typeof r.tz === 'string' && r.tz ? { tz: r.tz } : {}), items };
}

// A photo is any picture the profile keeps on a workout or filed under a day; a video is not one.
const isPhoto = (m: unknown) => isMap(m) && m.kind === 'image' && typeof m.hash === 'string' && typeof m.mime === 'string' && MIMES.has(m.mime);

export function lastLogged(S: Profile, key: string, iso = '9999-12-31') {
  let last: string | null = null;
  const see = (d: unknown) => { if (typeof d === 'string' && ISO.test(d) && d <= iso && (!last || d > last)) last = d; };
  if (key === 'weight') {
    for (const b of rows(S?.bodyweight)) if (Number(b.w) > 0) see(b.d);
  } else if (key === 'photos') {
    for (const p of Object.values(isMap(S?.dayPhotos) ? S.dayPhotos : {})) if (isMap(p) && isPhoto(p.m)) see(p.d);
    for (const w of rows(S?.workouts)) if (Array.isArray(w.media) && w.media.some(isPhoto)) see(w.d);
  } else {
    const k = key === BP_KEY ? 'bpSys' : key;
    for (const e of rows(S?.measurements)) {
      const v = k.startsWith('other:') ? num(rows(e.other).find(o => o.id === k.slice(6))?.value) : num(e[k]);
      if (v != null && (k.startsWith('other:') ? v >= 0 : v > 0)) see(e.d);
    }
  }
  return last;
}

export function itemDue(item: CheckinItem, last: string | null, iso: string) {
  const anchor = last && (!item.since || last > item.since) ? last : (item.since || last);
  if (!anchor) return true;
  const days = dayNum(iso) - dayNum(anchor);
  if (days < item.every) return false;
  return (days - item.every) % Math.min(item.every, OVERDUE_EVERY) === 0;
}

export function dueKeys(S: Profile, iso: string) {
  const r = reminderOf(S);
  if (!r.on) return [];
  return Object.entries(r.items).filter(([k, item]) => itemDue(item, lastLogged(S, k, iso), iso)).map(([k]) => k);
}

export function dueKind(keys: string[]) {
  const photos = keys.includes('photos'), measure = keys.some(k => k !== 'photos');
  return photos && measure ? 'both' : photos ? 'photos' : measure ? 'measure' : null;
}

/** The push for a day with `kind` due. */
export function checkinPush(kind: unknown) {
  const c = CHECKIN_COPY;
  const body = kind === 'photos' || kind === 'both' || kind === 'measure' ? c[kind] : undefined;
  return { title: c.title, body: body || c.measure, tag: 'checkin' };
}
