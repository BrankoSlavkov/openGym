/* "Compare with others here": how one profile sits against everyone else on this instance.
 *
 * Two gates, both required. The admin switches the feature on for the instance (`community`
 * in coach.json), and each person opts in for themselves (`share` in their coach record). A
 * profile that does not share sees nothing — the trade is symmetric on purpose.
 *
 * What is computed is deliberately coarse: a median across at least MIN_PEOPLE participants
 * per number, never a single person's value, never a body weight, never a date. With three
 * people the median is still one person's number, so the floor is a floor on *plausibility*
 * of guessing whose, not a cryptographic guarantee; the docs say so.
 *
 * Everything is read from the state files on disk — the same ones the Coach reads for a
 * review — and cached for a few minutes, because a box with forty profiles should not parse
 * forty JSON blobs on every open of the sheet.
 */
import * as cfgStore from './config.ts';
import { readState, listUserIds, isSharing } from './jobs.ts';
import { libraryHas, libraryName } from './core/library.ts';
import { asRecord } from '../narrow.ts';
import type { CoachState } from './jobs.ts';

type Participant = { sessionsPerWeek: number; best: Record<string, number> };
/** A list of the state's, read as rows (anything but an object reads as an empty one). */
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(Boolean).map(asRecord) : []);

export const MIN_PEOPLE = 3;
export const MAX_EXERCISES = 12;
const WEEKS_STRENGTH = 12;
const WEEKS_FREQUENCY = 8;
const CACHE_MS = 5 * 60000;
const LB_TO_KG = 0.45359237;
const REP_CAP = 12;   // mirrors frontend/src/lib/onerm.js: past twelve reps the estimate stops meaning much

// Mirror of frontend/src/lib/workout-model.ts isWarmupRow: an explicit phase wins over the
// legacy boolean.
const isWarmup = (s: Record<string, unknown>) => {
  const ph = typeof s?.phase === 'string' ? s.phase.trim().toLowerCase() : '';
  if (ph) return ph === 'warmup' || ph === 'warm-up' || ph === 'warm_up';
  return s?.warmup === true;
};
const epley = (w: number, r: number) => w * (1 + Math.min(r, REP_CAP) / 30);
const round1 = (n: number) => Math.round(n * 10) / 10;
const median = (arr: number[]) => {
  const a = arr.filter(n => Number.isFinite(n)).sort((x, y) => x - y);
  return a.length ? a[Math.floor(a.length / 2)] : null;
};
const isoDaysAgo = (days: number) => { const d = new Date(); d.setDate(d.getDate() - days); return d.toISOString().slice(0, 10); };

/** One participant, reduced to what the cohort reads: kg throughout.
 *
 * Catalogue exercises only. An entry's id is whatever that person's client wrote, and the ids
 * that enough people share are put, as they are, into every other sharing person's review and
 * debrief prompt — so three accounts that log the same made-up id could write into a stranger's
 * prompt. A custom exercise's id is minted per person and never means the same lift on two
 * accounts anyway, so nothing a real comparison needs is lost. */
function participant(S: CoachState): Participant | null {
  const since = isoDaysAgo(WEEKS_STRENGTH * 7);
  const sinceFreq = isoDaysAgo(WEEKS_FREQUENCY * 7);
  const toKg = S.unit === 'lb' ? LB_TO_KG : 1;
  const workouts = list(S.workouts).filter(w => w.d && String(w.d) >= since);
  if (!workouts.length) return null;
  const best: Record<string, number> = {};
  workouts.forEach(w => list(w.entries).forEach(en => {
    if (!libraryHas(String(en.id))) return;
    const id = String(en.id);
    list(en.sets).forEach(s => {
      const sw = Number(s.w), sr = Number(s.r);
      if (!s.done || isWarmup(s) || !(sw > 0) || !(sr > 0)) return;
      const est = epley(sw * toKg, sr);
      if (est > (best[id] || 0)) best[id] = est;
    });
  }));
  const recent = workouts.filter(w => String(w.d) >= sinceFreq).length;
  return { sessionsPerWeek: round1(recent / WEEKS_FREQUENCY), best };
}

let cache: { at: number; rows: Map<string, Participant> } | null = null;
let generation = 0;
export function invalidate() { generation++; cache = null; }

async function rows(): Promise<Map<string, Participant>> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.rows;
  const out = new Map<string, Participant>();
  const started = generation;
  for (const uid of listUserIds()) {
    if (!isSharing(uid)) continue;
    const S = await readState(uid);
    if (!S) continue;
    const p = participant(S);
    if (p) out.set(uid, p);
  }
  if (started !== generation) return rows();
  cache = { at: Date.now(), rows: out };
  return out;
}

/** Everything the sheet shows, in the requester's unit. */
export async function computeCohort(uid: string) {
  if (!isSharing(uid)) return { ok: false as const, enabled: true, sharing: false };
  const S = await readState(uid);
  const all = await rows();
  if (!isSharing(uid)) return { ok: false as const, enabled: true, sharing: false };
  const people = all.size;
  if (people < MIN_PEOPLE) return { ok: false as const, enabled: true, sharing: true, people, minPeople: MIN_PEOPLE };

  const me = all.get(uid) || null;
  const unit = S?.unit === 'lb' ? 'lb' : 'kg';
  const out = (v: number | null) => (v == null ? null : round1(unit === 'lb' ? v / LB_TO_KG : v));

  const byEx = new Map<string, number[]>();
  for (const p of all.values()) {
    for (const [id, est] of Object.entries(p.best)) {
      const l = byEx.get(id) ?? [];
      byEx.set(id, l);
      l.push(est);
    }
  }
  const exercises = [...byEx.entries()]
    .filter(([, list]) => list.length >= MIN_PEOPLE)
    .map(([id, list]) => ({ id, name: libraryName(id), people: list.length, medianKg: median(list), youKg: me?.best[id] ?? null, list }))
    .sort((a, b) => b.people - a.people || (a.name ?? '').localeCompare(b.name ?? ''))
    .slice(0, MAX_EXERCISES);

  // Where the requester stands: for each listed exercise they trained, the share of the
  // *other* participants whose best is at or below theirs, averaged.
  const ranks = exercises.filter(x => x.youKg != null).map(x => {
    const others = x.list.length - 1;
    if (others <= 0) return null;
    const you = x.youKg ?? 0;   // only exercises with a value of yours are here
    const below = x.list.filter(v => v <= you).length - 1;
    return below / others;
  }).filter((v): v is number => v != null);
  const rankPct = ranks.length ? Math.round(ranks.reduce((a, b) => a + b, 0) / ranks.length * 100) : null;

  return {
    ok: true as const, enabled: true, sharing: true, people, minPeople: MIN_PEOPLE, unit,
    sessionsPerWeek: { median: median([...all.values()].map(p => p.sessionsPerWeek)), you: me?.sessionsPerWeek ?? 0 },
    exercises: exercises.map(x => ({ id: x.id, name: x.name, people: x.people, median: out(x.medianKg), you: out(x.youKg) })),
    rankPct
  };
}

/** The compact form a prompt gets — kg regardless of the requester's unit, or null. */
export async function cohortForPayload(uid: string) {
  try {
    if (!cfgStore.load().community || !isSharing(uid)) return null;
    const all = await rows();
    if (!isSharing(uid) || all.size < MIN_PEOPLE) return null;
    const me = all.get(uid) || null;
    const byEx = new Map<string, number[]>();
    for (const p of all.values()) for (const [id, est] of Object.entries(p.best)) {
      const l = byEx.get(id) ?? [];
      byEx.set(id, l);
      l.push(est);
    }
    const exercises = [...byEx.entries()]
      .filter(([, list]) => list.length >= MIN_PEOPLE)
      .map(([id, l]) => ({ id, name: libraryName(id), median: round1(median(l) ?? 0), you: me?.best[id] != null ? round1(me.best[id]) : null }))
      .sort((a, b) => Number(b.you != null) - Number(a.you != null) || (a.name ?? '').localeCompare(b.name ?? ''))
      .slice(0, MAX_EXERCISES);
    return {
      unit: 'kg', people: all.size,
      sessionsPerWeek: { median: median([...all.values()].map(p => p.sessionsPerWeek)), you: me?.sessionsPerWeek ?? 0 },
      exercises
    };
  } catch { return null; }
}
