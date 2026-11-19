/* What actually leaves this server.
 *
 * The consent screen makes a promise about which categories of data reach the provider, and
 * this file is where that promise is either kept or quietly broken. So it is built as an
 * allowlist: every field is copied in by name. Nothing is spread, nothing is passed through,
 * and a field added to the state blob next year cannot ride along by accident — which is the
 * property the FR-11 test actually asserts.
 *
 * Excluded on purpose and permanently: the profile's display name and user id (an opaque
 * handle stands in), passkey and credential material, push subscriptions, invite data, theme
 * and appearance settings, and every other profile's everything.
 */
import { asRecord, isRecord, at } from '../../narrow.ts';

type Row = Record<string, unknown>;
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const rows = (value: unknown) => list(value).filter(isRecord);
const workoutRows = (value: unknown) => rows(value)
  .filter((w): w is Row & { d: string } => typeof w.d === 'string' && !!w.d);
const exercise = (id: unknown) => typeof id === 'string' ? LIB_BY_ID.get(id) : undefined;
const exerciseName = (id: unknown) => exercise(id)?.n || null;
const asIds = (value: unknown) => (Array.isArray(value) ? list(value) : [value]);
const hasItems = (value: unknown) => (typeof value === 'string' || Array.isArray(value)) && value.length > 0;
const scalar = (value: unknown) =>
  typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number' ? value : undefined;

import { glyphStr } from './glyphs.ts';
import { cleanProgrammeGoal } from '../../../packages/shared/src/coach/programme-goal.ts';
import { LIBRARY, LIB_BY_ID, libraryHas, libraryName, librarySlice, swapSlice, isStretch, MAX_LIBRARY, ownsNoDumbbells, gymMachines } from './library.ts';
import { muscleLoad, gymOf, challengesOf, recordsOf, measurementsOf, healthOf, rotationOf } from './context.ts';
import { shareOf } from './categories.ts';
import { asksForBodyweight, cleanHits } from './routine-library.ts';

export const CONTRACT = 1;
// Bounds from FR-22. A review reads a training block, not a training career: more history
// makes the payload bigger and the reading vaguer, not better.
export const MAX_WEEKS = 12;
export const MAX_SESSIONS = 60;
// A review reads from the last review on, but never fewer than this many sessions: a review a
// day after the last one still needs enough training to judge a trend.
export const MIN_REVIEW_SESSIONS = 12;
// The most a session note can be: the app's own cap (frontend/src/lib/history.ts NOTE_MAX, pinned
// by api/test/payload-parity.test.js), so a note the athlete wrote arrives whole and the bound only
// holds for a document edited outside the app. It was 300 here, and a 500-character note reached
// the model cut off mid-sentence.
export const NOTE_MAX = 2000;
// Last-resort ceiling for a free-text note/refine (issue #267). The real limit is the admin's
// `maxMessageLen`, enforced in jobs.js before a message ever reaches this module — this module
// stays a pure allowlist with no config import of its own, so it keeps its own constant instead.
// It has to stay >= config.js's MAX_MESSAGE_LEN_CEILING, or a raised admin limit would still get
// clipped back down here.
export const MAX_NOTE_CHARS = 4000;
// The ceiling on a whole payload, as JSON characters, which the server checks before a job
// leaves (jobs.js). Every field below is bounded on its own; this is the backstop for how many
// of them there are, and for a field added later that nobody bounded. A deliberately extreme
// history (30 routines of 12 exercises, 200 custom exercises, 60 twelve-exercise sessions in
// the review window) builds a review of about 240k; ordinary ones stay under 50k.
export const MAX_PAYLOAD_CHARS = 300_000;

/* ---------- what a person typed, bounded ----------
   Every free-text field below rides into the prompt, and the prompt is paid for by whoever runs
   the instance: the Coach spends one instance-wide key. The intake screen caps what it lets you
   type, but this module never sees that screen. It reads the profile from a POST body or from
   the synced state, and a client can fill either with megabytes (the only server limit is the
   5 MB body cap). So the text is cut here, the one place a payload is built, to the limits the intake screen shows (CoachIntake.tsx). The system prompt already
   reads this text as data rather than instruction (common rule 3); the bound is about size.
   A field of the wrong type reads as absent rather than as "[object Object]". */
// A routine exercise's plan note as the model reads it: enough for a cue or two.
export const EX_NOTE_MAX = 300;
export const PROFILE_TEXT_MAX = { limitations: 600, likes: 300, dislikes: 300, notes: 600 };
// Goal and experience are enum words today (strength, returning, ...); 40 leaves room for new
// ones without letting either carry a paragraph.
export const PROFILE_WORD_MAX = 40;
// The equipment taxonomy has 28 values, the longest 20 characters.
export const PROFILE_EQUIPMENT_MAX = 40;
// Routine, workout and custom-exercise names have no length limit in the app. The Coach writes
// its own names at 40 (validate.ts); twice that keeps any name a person would really type.
export const NAME_MAX = 80;
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
const word = (v: unknown, n: number) => (typeof v === 'string' && v ? v.slice(0, n) : null);

// Zero reads as absent, as `|| null` always made it; anything else is clamped into range.
const count = (v: unknown, lo: number, hi: number) => {
  const n = typeof v === 'number' || typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) && n ? Math.min(hi, Math.max(lo, Math.round(n))) : null;
};
// A weekday is 0-6, as a number or a one-digit string; null must not turn into Sunday.
const weekday = (d: unknown) => (typeof d === 'number' ? d : typeof d === 'string' && /^\d$/.test(d) ? Number(d) : NaN);

/* ---------- what the plan and the log hold, bounded by type ----------
   The plan, the logged sets, the body-weight series and the exercise ids come from the same
   client-written state as the profile, and PUT /api/data checks no more than that workouts and
   routines are arrays. A field copied as it came is a field that can carry a megabyte of text
   into the prompt, so each one is read by what it is meant to be. Anything else reads as
   absent, as a wrong-typed profile field does. */
// The app's own ids are uid() (13 characters) or a four-digit catalogue number; 64 is room for
// any id an import or an older build ever wrote, and no room for a paragraph.
export const ID_MAX = 64;
// The progression engine's policies (frontend/src/lib/progression.ts POLICIES, validate.ts).
const POLICIES = ['off', 'linear', 'greyskull', 'double', 'steady', 'triple', 'undulating', 'density', 'ladder', 'time'];
const ident = (v: unknown) => (typeof v === 'string' ? v.slice(0, ID_MAX) : typeof v === 'number' && Number.isFinite(v) ? v : null);
const policy = (v: unknown) => POLICIES.find(p => p === v) ?? null;
// A finite number, or a number written as a short string (the app writes numbers, but a
// hand-made import may not, and the model reads "20" as well as 20). Kept as given rather than
// converted, so a Coach change's `before` still equals what the plan holds.
const NUMERIC = /^-?\d{1,9}(\.\d{1,6})?$/;
const num = (v: unknown) => ((typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && NUMERIC.test(v)) ? v : undefined);
// A date is the ISO day every screen writes; anything else is not a date.
const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
// The equipment of the profile the app is filtering by, or nothing when filtering is off.
function activeEquipment(S: Row) {
  if (!S.equipFilterOn) return [];
  const prof = rows(S.equipProfiles).find(x => x && x.id === S.activeEquipId);
  return list(prof?.equipment);
}
function cleanProfile(profile: Row) {
  const days = list(profile.preferredDays);
  const equipment = list(profile.equipment);
  return {
    goal: word(profile.goal, PROFILE_WORD_MAX),
    experience: word(profile.experience, PROFILE_WORD_MAX),
    daysPerWeek: count(profile.daysPerWeek, 1, 7),
    // Weekdays 0-6, each once: seven entries is the whole week, so anything past that is noise.
    preferredDays: [...new Set(days.map(weekday).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))],
    sessionMin: count(profile.sessionMin, 1, 24 * 60),
    equipment: equipment.filter((e): e is string => typeof e === 'string' && !!e).slice(0, PROFILE_EQUIPMENT_MAX).map(e => e.slice(0, PROFILE_WORD_MAX)),
    limitations: text(profile.limitations, PROFILE_TEXT_MAX.limitations),
    likes: text(profile.likes, PROFILE_TEXT_MAX.likes),
    dislikes: text(profile.dislikes, PROFILE_TEXT_MAX.dislikes),
    notes: text(profile.notes, PROFILE_TEXT_MAX.notes)
  };
}

/* ---------- the data categories the consent screen names (FR-09/10) ----------
   Kept here, next to the code that acts on it, and rendered by the consent UI from the same
   list — a screen that drifts from the payload is worse than no screen. */
export { DATA_CATEGORIES } from './categories.ts';

/* ---------- reading a session the way the engine reads it ----------
   Duplicated from frontend/src/lib/history.ts rather than shared: the two runtimes have no
   build step in common, and this is the same trade-off server.js already made for
   effectiveRoutineId. frontend/src/lib/coach-parity.test.ts pins modeOf, isBw and isPerSide
   against the frontend's own copies over a shared table of configs, so the duplicate cannot
   drift silently — which it otherwise would have, quietly, when v1.2.4 taught the app about
   bodyweight work. isWarmupSet and readSession are duplicated the same way but were pinned by
   nothing; api/test/payload-parity.test.js pins them now. It has to be a separate file: that
   test imports the frontend's own readSession, and a vitest test cannot import into a
   node:test file or back. */
export const modeOf = (cfg: unknown, ex: unknown) => {
  const m = at(cfg, 'mode');
  if (m === 'reps' || m === 'time' || m === 'cardio') return m;
  return at(ex, 'bp') === 'cardio' ? 'cardio' : 'reps';
};

/* Two flags that ride on top of a mode rather than making new ones (upstream #31/#32), and
   both matter to the Coach for the same reason: on a bodyweight exercise `w` is *added* load,
   so it is 0 on a perfectly good session, and every load-shaped signal — volume, e1RM, "is it
   going up" — reads as a flat zero. A Coach that could not see this would look at a push-up
   progression that is working and propose adding weight to a push-up.

   Absent reads as false on every plan written before these existed, exactly as upstream. */
export const isBw = (cfg: unknown, ex: unknown) => {
  const value = at(cfg, 'bodyweight');
  return value != null ? !!value : at(ex, 'eq') === 'body weight';
};
export const isPerSide = (cfg: unknown) => !!at(cfg, 'side');
// Mirror of frontend/src/lib/workout-model.ts isWarmupRow: an explicit phase wins, else the
// legacy boolean. A warm-up row is prep, not the session: it is filtered out of the stall
// count exactly as progression.ts filters it, it never counts as a done set or a top set,
// and where it does travel (the last few sessions in full) it is flagged so the model reads
// "0x12 warm-up" as what it is rather than as a failed set.
export const isWarmupSet = (value: unknown) => {
  const s = asRecord(value);
  const ph = typeof s.phase === 'string' ? s.phase.trim().toLowerCase() : '';
  if (ph) return ph === 'warmup' || ph === 'warm-up' || ph === 'warm_up';
  return s?.warmup === true;
};
function readSession(entry: Row, fallback: Row | undefined) {
  const target = (isRecord(entry.target) ? entry.target : fallback) ?? {};
  const ex = exercise(entry.id);
  const mode = modeOf(target, ex);
  const bw = isBw(target, ex);
  const logged = setsOf(entry).filter(s => !isWarmupSet(s));
  // Triple progression's per-set aims (frontend readSession): only on the session's own target.
  const rowGoals = mode === 'reps' && entry && entry.target && Array.isArray(target.rowReps) && target.rowReps.length
    ? list(target.rowReps).map(r => Math.max(0, Number(r) || 0)) : null;
  const planned = rowGoals ? rowGoals.length : Number(target.sets || logged.length);
  const enough = logged.length >= planned;
  // Only the sets the plan asked for decide whether the session was hit, exactly as
  // frontend/src/lib/progression.ts readSession has done since issue #233. This copy graded
  // every logged set, so a fourth set taken short of the goal on a clean 3x10 was a hit in the
  // app and a miss here — and stallCount, reading only this copy, reported a stall the athlete
  // never had. `count` below stays the real total: extra sets are exactly how bodyweight work
  // is meant to grow (#33), they just do not decide whether the prescription was met.
  // Only a plan the session itself carried may decide where that line falls, as on the
  // frontend: a Hevy or CSV import has no target of its own, and slicing it to the `fallback`
  // config's set count would grade the warm-up end of a session nobody planned that way.
  const sets = entry && entry.target ? logged.slice(0, Math.max(1, planned)) : logged;
  if (mode === 'time') {
    const goal = Number(target.sec || 0);
    const held = sets.map(s => (s.done ? Number(s.sec || 0) : 0));
    return { mode, bw, goal, ok: goal > 0 && enough && held.length > 0 && held.every(h => h >= goal) };
  }
  const goal = rowGoals ? Math.max(...rowGoals) : Number(target.reps || 0);
  const reps = sets.map(s => (s.done ? Number(s.r || 0) : 0));
  // Set count is the dimension bodyweight work grows once reps hit their ceiling (upstream
  // #33), so it travels alongside the reps rather than being inferred from them downstream.
  const done = logged.filter(s => s.done).length;
  return { mode, bw, goal, count: done, ok: goal > 0 && enough && reps.length > 0 && reps.every((r, k) => r >= (rowGoals ? rowGoals[k] ?? goal : goal)) };
}
/** Consecutive misses counting back from the most recent session. */
export function stallCount(sessions: readonly { ok?: unknown }[]) {
  let n = 0;
  for (let i = sessions.length - 1; i >= 0; i--) { if (sessions[i].ok) break; n++; }
  return n;
}

/* ---------- plan cleaning (mirrors plan-share.ts cleanEx) ---------- */
function cleanEx(e: Row) {
  const o: {
    id: ReturnType<typeof ident>;
    name: string | null;
    sets: ReturnType<typeof num>;
    note?: string;
    subs?: string[];
    warmup?: string;
    warmupRows?: ReturnType<typeof warmupRowsOut>;
    warmupSets?: number;
    [key: string]: unknown;
  } = { id: ident(e.id), name: exercise(e.id)?.n || null, sets: num(e.sets) };
  const mode = modeOf(e, exercise(e.id));
  o.mode = mode;
  const put = (k: string, v: unknown) => { const n = num(v); if (n !== undefined) o[k] = n; };
  if (mode === 'cardio') { put('min', e.min); put('speed', e.speed); }
  else if (mode === 'time') { put('sec', e.sec); if (e.weight) put('weight', e.weight); }
  else { put('reps', e.reps); if (e.weight) put('weight', e.weight); }
  if (policy(e.prog)) o.prog = e.prog;
  if (Number(e.inc) > 0) put('inc', e.inc);
  put('repsMin', e.repsMin);
  // repsMax is the ceiling that turns "+1 rep forever" into "add a set and start over"; without
  // it the Coach cannot see, or propose, how a bodyweight exercise is meant to progress.
  put('repsMax', e.repsMax);
  // Triple progression's set ceiling: `sets` is where its cycle starts, `setsMax` where it ends.
  put('setsMax', e.setsMax);
  // Written out only when they disagree with the catalogue, matching plan-share.ts — an
  // absent flag has always meant "whatever the exercise says", and still does.
  if (e.bodyweight != null) o.bodyweight = !!e.bodyweight;
  if (e.side) o.side = true;
  // A superset tag is an id the app mints (sg-0-1, hs + uid()), so it is bounded like one.
  if (e.sg) o.sg = ident(e.sg);
  // The plan's own note on the exercise and its backups (#1003), so a review or a revision
  // keeps what the person (or an earlier plan) wrote instead of starting it over.
  if (typeof e.note === 'string' && e.note.trim()) o.note = text(e.note.trim(), EX_NOTE_MAX);
  const subs = list(e.subs).filter((x): x is string => typeof x === 'string' && !!x).slice(0, 5).map(x => x.slice(0, ID_MAX));
  if (subs.length) o.subs = subs;
  // How the slot warms up (frontend/src/lib/warmup-ramp.ts), so the Coach can explain it or
  // suggest another: its own choice, a block of its own as shares of the work weight, or the
  // older number of ramp sets. Absent means it follows the app's setting (`prefs.warmups`).
  const warmup = WARMUP_MODES.find(mode => mode === e.warmup);
  if (warmup) o.warmup = warmup;
  if (e.warmup === 'own') { const rows = warmupRowsOut(e.warmupRows); if (rows.length) o.warmupRows = rows; }
  else if (!o.warmup && Number(e.warmupSets) > 0) o.warmupSets = Math.min(5, Math.round(Number(e.warmupSets)));
  return o;
}

export const WARMUP_MODES = ['auto', 'own', 'none'];
/* A block of your own the way the model reads and writes it: `{ bar: true, reps }` for the bare
   bar, `{ pct, reps }` for a share of the work weight (0 the body alone). Five rows at most. */
export function warmupRowsOut(value: unknown) {
  return rows(value).slice(0, 5).map(r => {
    const reps = Math.round(Number(r.r));
    if (!(reps >= 1 && reps <= 30)) return null;
    if (r.wb === true) return { bar: true, reps };
    const pct = Number(r.wp);
    return Number.isFinite(pct) && pct >= 0 && pct <= 95 ? { pct: Math.round(pct), reps } : null;
  }).filter(x => x !== null);
}

/* ---------- programmes (frontend/src/lib/programmes.ts) ----------
   A block of 1 to 16 weeks over the routines, each week with its own %1RM or RPE per exercise
   and maybe a deload. The Coach sees them so it can revise one, or write a new one. Bounded:
   the six most recent, and a week's targets cut at MAX_PROGRAMME_TARGETS. */
export const MAX_PROGRAMMES = 6;
export const MAX_PROGRAMME_TARGETS = 24;
const half = (v: number) => Math.round(v * 2) / 2;
function programmeWeekOut(input: unknown) {
  const out: { deload?: boolean; rpe?: number; targets?: { exId: ReturnType<typeof ident>; routineId?: string; pct?: number; rpe?: number }[] } = {};
  if (!isRecord(input)) return out;
  const w = input;
  if (w.deload === true) out.deload = true;
  const rpe = Number(w.rpe);
  if (rpe >= 6 && rpe <= 10) out.rpe = half(rpe);
  const targets = [];
  if (w.t && typeof w.t === 'object' && !Array.isArray(w.t)) {
    for (const [k, v] of Object.entries(w.t).slice(0, MAX_PROGRAMME_TARGETS)) {
      if (!isRecord(v)) continue;
      const at = k.indexOf(':');
      const exId = (at < 0 ? k : k.slice(at + 1)).slice(0, ID_MAX);
      const routineId = at < 0 ? null : k.slice(0, at).slice(0, ID_MAX);
      const pct = Number(v.pct), r = Number(v.rpe);
      const t = { exId, ...(routineId ? { routineId } : {}), ...(pct >= 30 && pct <= 110 ? { pct: half(pct) } : {}), ...(r >= 6 && r <= 10 ? { rpe: half(r) } : {}) };
      if (t.pct != null || t.rpe != null) targets.push(t);
    }
  }
  if (targets.length) out.targets = targets;
  return out;
}
export function programmesOut(S: Row | null | undefined, now?: number) {
  const all = S?.programmes && typeof S.programmes === 'object' && !Array.isArray(S.programmes) ? Object.values(asRecord(S.programmes)) : [];
  const run = isRecord(S?.programme) ? S.programme : null;
  return all.filter(isRecord).filter(p => typeof p.id === 'string' && p.id)
    .sort((a, b) => (
      Number(b.id === run?.id) - Number(a.id === run?.id) || (Number(b.at) || 0) - (Number(a.at) || 0)
    ))
    .slice(0, MAX_PROGRAMMES)
    .map(p => {
      const weeks = list(p.weeks).slice(0, 16).map(programmeWeekOut);
      const running = run && run.id === p.id && typeof run.startedOn === 'string';
      const goal = cleanProgrammeGoal(p.goal);
      return {
        id: ident(p.id), name: text(String(p.name ?? ''), NAME_MAX), weeks: weeks.length ? weeks : [{}],
        ...(goal ? { goal } : {}),
        ...(running ? { running: { startedOn: day(run.startedOn), week: runWeek(run, now, weeks.length || 1), ...(typeof run.pausedOn === 'string' ? { paused: true } : {}) } } : {})
      };
    });
}
// The week of the block a running programme is in today, by whole weeks since it started (the
// app counts calendar weeks from the profile's week start; a week either way is close enough here).
function runWeek(run: Row, now: number | undefined, weeks: number) {
  const start = Date.parse(String(run.startedOn).slice(0, 10) + 'T12:00:00Z');
  if (!Number.isFinite(start)) return 1;
  return Math.min(weeks, Math.max(1, Math.floor(((now !== undefined && Number.isFinite(now) ? now : Date.now()) - start) / (7 * 86400000)) + 1));
}
/**
 * The plan reduced to exactly the fields that decide whether it has *changed* — mode-aware,
 * with every absent value written out as a zero so "no weight" and "0 kg" cannot hash apart.
 *
 * frontend/src/lib/coach.ts mirrors this function field for field. That duplication is the
 * price of the two runtimes sharing no build step, and it is load-bearing: if the two ever
 * disagree, every proposal reads as stale and the feature quietly stops working. coach.test.ts
 * pins them together against shared fixtures.
 */
export function canonicalPlan(S: Row) {
  const custom = new Map(rows(S.customEx).map(c => [c.id, c]));
  const exOf = (id: unknown) => exercise(id) ?? custom.get(id);
  const week = asRecord(S.week);
  return {
    routines: rows(S.routines).map(r => ({
      id: scalar(r.id), name: scalar(r.name) || '', prog: scalar(r.prog) || '',
      ex: rows(r.ex).map(e => {
        const mode = modeOf(e, exOf(e.id));
        return {
          id: scalar(e.id), mode, sets: scalar(e.sets) || 0,
          reps: mode === 'reps' ? (scalar(e.reps) || 0) : 0,
          sec: mode === 'time' ? (scalar(e.sec) || 0) : 0,
          min: mode === 'cardio' ? (scalar(e.min) || 0) : 0,
          speed: mode === 'cardio' ? (scalar(e.speed) || 0) : 0,
          weight: mode === 'cardio' ? 0 : (scalar(e.weight) || 0),
          prog: scalar(e.prog) || '', inc: scalar(e.inc) || 0, repsMin: scalar(e.repsMin) || 0, repsMax: scalar(e.repsMax) || 0,
          // Resolved rather than copied: the fingerprint has to change when a plan starts
          // disagreeing with the catalogue, and `bodyweight: undefined` and an exercise the
          // dataset already calls bodyweight are the same plan and must hash the same.
          bodyweight: isBw(e, exOf(e.id)), side: isPerSide(e),
          sg: scalar(e.sg) || ''
        };
      })
    })),
    // A weekday holds a routine-id list. `[].concat` folds a legacy bare string and a
    // one-element list to the same shape (so their fingerprint is identical); `?.length` keeps
    // a stray `[]` out; insertion order is preserved and never sorted (it is the merge order).
    week: Object.fromEntries([1, 2, 3, 4, 5, 6, 0].filter(d => hasItems(week[d])).map(d => [d, asIds(week[d])]))
  };
}

// `now` dates a running programme's week (the job's clock, so a payload is the same whenever it is built).
export function cleanPlan(S: Row, now?: number) {
  // Names are typed by the person, so they are cut like the profile's text. The icon is held to
  // what the validator lets a plan carry (an icon key or a legacy emoji, core/glyphs.js): it is
  // the client's state, and free text in it would ride into every prompt.
  const routines = rows(S.routines).map(r => ({
    id: ident(r.id), name: r.name == null ? r.name : text(String(r.name), NAME_MAX),
    emoji: r.emoji == null ? r.emoji : glyphStr(String(r.emoji)),
    ...(policy(r.prog) ? { prog: r.prog } : {}),
    ex: rows(r.ex).map(cleanEx)
  }));
  // A weekday holds routine ids, so each entry is bounded like one.
  const week: Record<number, ReturnType<typeof ident>[]> = {};
  const schedule = asRecord(S.week);
  for (const d of [1, 2, 3, 4, 5, 6, 0]) if (hasItems(schedule[d])) week[d] = asIds(schedule[d]).map(ident);
  const programmes = programmesOut(S, now);
  return { routines, week, ...(programmes.length ? { programmes } : {}) };
}

// The catalogue lives in library.js; re-exported so older imports keep resolving.
export { LIBRARY, MAX_LIBRARY, libraryHas, libraryName, librarySlice, isStretch };

/* ---------- effort scale (mirrors history.ts effortOf) ---------- */
const effortOf = (S: Row) => {
  const e = S && S.effort;
  return e === 'none' || e === 'rir' || e === 'rpe' ? e : (S && S.showRir ? 'rir' : 'none');
};

/* ---------- window + aggregates ---------- */
const iso = (d: Date) => d.toISOString().slice(0, 10);

// `since` is the last review's time: epoch ms (how lib/coach.js stores it) or an ISO string.
export function sinceDay(at: unknown) {
  if (at == null || at === '') return null;
  const t = typeof at === 'number' || /^\d+$/.test(String(at)) ? Number(at) : Date.parse(String(at));
  return Number.isFinite(t) ? iso(new Date(t)) : null;
}

export function reviewWindow(S: Row, since: unknown) {
  const all = workoutRows(S.workouts);
  const cutoffDate = new Date(); cutoffDate.setDate(cutoffDate.getDate() - MAX_WEEKS * 7);
  const cutoff = iso(cutoffDate);
  const recent = all.filter(w => w.d >= cutoff);
  const day = sinceDay(since);
  if (!day || day <= cutoff) return recent.slice(-MAX_SESSIONS);
  const fresh = recent.filter(w => w.d >= day);
  return (fresh.length >= MIN_REVIEW_SESSIONS ? fresh : recent.slice(-MIN_REVIEW_SESSIONS)).slice(-MAX_SESSIONS);
}

function aggregates(S: Row, workouts: ReturnType<typeof workoutRows>) {
  // Per-exercise stall/deload picture, computed over the same sessions the engine would see.
  const byEx = new Map<unknown, ReturnType<typeof readSession>[]>();
  const planCfg = new Map<unknown, Row>();
  rows(S.routines).forEach(r => rows(r.ex).forEach(e => planCfg.set(e.id, e)));
  rows(S.workouts).forEach(w => entriesOf(w).forEach(en => {
    if (!setsOf(en).some(s => s.done)) return;
    const session = readSession(en, planCfg.get(en.id));
    const sessions = byEx.get(en.id);
    if (sessions) sessions.push(session);
    else byEx.set(en.id, [session]);
  }));
  const exercises = [];
  for (const [id, sessions] of byEx) {
    const stalls = stallCount(sessions);
    if (stalls > 0 || sessions.length >= 3) {
      exercises.push({ id: ident(id), name: exerciseName(id), sessions: sessions.length, stalls, lastOk: !!sessions[sessions.length - 1]?.ok });
    }
  }

  // Adherence: what the week asked for against what actually happened.
  const trained = new Set(workouts.map(w => w.d));
  // A combined day already counts as 1 — this counts days scheduled, not routines.
  const plannedDays = Object.values(asRecord(S.week)).filter(hasItems).length;
  const reschedules = Object.entries(asRecord(S.dayPlan)).filter(([d]) => workouts.some(w => w.d === d) || d >= (workouts[0]?.d || '')).length;

  // Muscle coverage in the window, by body part — the "not trained" gap the Stats screen shows.
  const hit: Record<string, number> = {};
  workouts.forEach(w => entriesOf(w).forEach(en => {
    const work = setsOf(en).filter(s => s.done && !isWarmupSet(s));
    if (!work.length) return;
    const bp = exercise(en.id)?.bp;
    if (bp) hit[bp] = (hit[bp] || 0) + work.length;
  }));

  const durations = workouts.map(w => (w.end && w.start ? Math.round((Number(w.end) - Number(w.start)) / 60000) : null)).filter((minutes): minutes is number => !!minutes);
  return {
    exercises,
    adherence: { plannedPerWeek: plannedDays, sessionsInWindow: workouts.length, distinctDays: trained.size, dayOverrides: reschedules },
    setsByBodyPart: hit,
    sessionMinutes: durations.length
      ? { median: durations.slice().sort((a, b) => a - b)[Math.floor(durations.length / 2)], min: Math.min(...durations), max: Math.max(...durations) }
      : null
  };
}

/** Every exercise id the plan names or the given workouts logged — the ones a proposal has to
 *  be able to refer to, so they ride in the library slice whatever the cap or the filter. */
// What a person said they want more of: the note or refine text and the profile's free fields.
export const REVIEW_FRESH = 24;
const focusTexts = (profile: ReturnType<typeof cleanProfile> | null, said: unknown) => [said, profile?.goal, profile?.likes, profile?.notes].filter(x => typeof x === 'string' && x);

function trainedIds(S: Row, workouts: Row[]) {
  const ids = new Set<unknown>();
  rows(S.routines).forEach(r => rows(r.ex).forEach(e => ids.add(e.id)));
  workouts.forEach(w => entriesOf(w).forEach(en => ids.add(en.id)));
  return [...ids].filter((id): id is string => typeof id === 'string');
}

// Only the most recent sessions carry full set-by-set detail; everything older in the window
// arrives as one line per exercise. The old payload sent every set of up to 60 sessions —
// 10k+ tokens a small local model cannot hold and a metered API should not be billed for —
// while stalls and trends already live in `aggregates`, computed over the full window.
export const FULL_DETAIL_SESSIONS = 3;
// The sessions a question in the chat sees: enough for "last week", not a review's whole window.
export const ASK_SESSIONS = 8;
// The library slice a chat question gets, for actions that name exercises (coach-146).
export const ASK_LIBRARY = 90;

// A set taken to failure (the app's "F", `failure: true`) is RIR 0 when nothing was rated.
type SetNumber = NonNullable<ReturnType<typeof num>>;
const setNumbers = ['w', 'r', 'sec', 'min', 'speed', 'rir', 'rpe'] as const;
type SetNumbers = Partial<Record<(typeof setNumbers)[number], SetNumber>>;
const fmtSet = (s: SetNumbers & { failure?: boolean; warmup?: boolean }) => {
  const eff = s.rir != null ? '@RIR' + s.rir : s.rpe != null ? '@RPE' + s.rpe : s.failure === true && !isWarmupSet(s) ? '@failure' : '';
  if (s.sec != null) return s.sec + 's' + eff;
  if (s.min != null) return s.min + 'min' + (s.speed != null ? '/' + s.speed : '') + eff;
  return (s.w != null ? s.w + 'x' : '') + (s.r != null ? s.r : '?') + eff;
};

/** One logged set, its numbers only. */
function cleanSet(s: Row) {
  const o: SetNumbers & { done: boolean; warmup?: boolean; failure?: boolean; note?: string } = { done: !!s.done };
  if (isWarmupSet(s)) o.warmup = true;
  else if (s.failure === true) o.failure = true;
  for (const k of setNumbers) { const n = num(s[k]); if (n !== undefined) o[k] = n; }
  return o;
}
const entriesOf = (w: Row) => rows(w.entries);
const setsOf = (en: Row) => rows(en.sets);
const targetOf = (en: Row) => (isRecord(en.target)
  ? { sets: num(en.target.sets), reps: num(en.target.reps), sec: num(en.target.sec), weight: num(en.target.weight) }
  : null);

/** One older workout as a summary: what was done, the top set, whether targets were hit. */
function compactWorkout(w: Row) {
  return {
    d: day(w.d),
    name: word(w.name, NAME_MAX),
    minutes: w.end && w.start ? Math.round((Number(w.end) - Number(w.start)) / 60000) : null,
    prs: list(w.prs).length,
    compact: true as const,
    entries: entriesOf(w).map(en => {
      const sets = setsOf(en).filter(s => !isWarmupSet(s)).map(cleanSet);
      const done = sets.filter(s => s.done);
      let top: ReturnType<typeof cleanSet> | undefined;
      done.forEach(s => {
        if (!top || Number(s.w || 0) * Number(s.r || 0) + Number(s.sec || 0) > Number(top.w || 0) * Number(top.r || 0) + Number(top.sec || 0)) top = s;
      });
      const target = targetOf(en);
      return {
        id: ident(en.id),
        name: exerciseName(en.id),
        done: done.length + '/' + sets.length,
        ...(target ? { target: fmtSet({ w: target.weight, r: target.reps, sec: target.sec }) } : {}),
        ...(top ? { top: fmtSet(top) } : {})
      };
    })
  };
}

/** One workout, reduced to what a coach reads. */
function cleanWorkout(w: Row) {
  return {
    d: day(w.d),
    name: word(w.name, NAME_MAX),
    minutes: w.end && w.start ? Math.round((Number(w.end) - Number(w.start)) / 60000) : null,
    ...(w.rating ? { rating: typeof w.rating === 'number' ? w.rating : text(String(w.rating), 20) } : {}),
    ...(w.note ? { note: String(w.note).slice(0, NOTE_MAX) } : {}),
    prs: list(w.prs).length,
    entries: entriesOf(w).map(en => ({
      id: ident(en.id),
      name: exerciseName(en.id),
      target: targetOf(en),
      // A set's own note rides along like the workout's note above (the app's set menu → Note).
      sets: setsOf(en).slice(0, MAX_SETS_PER_ENTRY).map(s => {
        const o = cleanSet(s);
        if (typeof s.note === 'string' && s.note.trim()) o.note = s.note.trim().slice(0, SET_NOTE_MAX);
        return o;
      })
    }))
  };
}
const SET_NOTE_MAX = 140;

// The most sets of one exercise a payload carries — far past any real session, and a bound on a
// running session the client sends along with a question (`today`).
const MAX_SETS_PER_ENTRY = 30;
const MAX_ENTRIES_TODAY = 40;

/** The session running in the app as the question is asked, bounded like a logged one. */
function cleanToday(a: unknown) {
  if (!isRecord(a) || !Array.isArray(a.entries)) return null;
  const w = { ...a, entries: rows(a.entries).slice(0, MAX_ENTRIES_TODAY), end: null };
  const out = cleanWorkout(w);
  return { ...out, minutes: num(a.minutes) ?? null };
}

/** The body-weight series between two days, each weigh-in a date and a number. */
function weighIns(S: Row, from: string | null, to: string | null) {
  // `w` is the day's one value as Settings → Daily weigh-in value picks it (frontend lib/weigh-ins.js);
  // a day with several weigh-ins says how many, so a 1 kg jump between two days reads as what it is.
  return rows(S.bodyweight)
    .map(b => ({ d: day(b?.d), w: num(b?.w), ...(Array.isArray(b?.ins) && b.ins.length > 1 ? { n: Math.min(b.ins.length, 99) } : {}) }))
    .filter(b => b.d && b.w !== undefined && (!from || b.d >= from) && (!to || b.d <= to));
}

// Which weigh-in stands for a day (Settings → Daily weigh-in value), said only when it is not the
// default first one of the morning, so a profile that never chose sends what it always sent.
const dailyOf = (S: Row) => (S?.bwDaily === 'avg' || S?.bwDaily === 'last' ? { daily: S.bwDaily } : {});

/* The room's medians are computed on this server, but from other people's synced workouts —
   state their own clients wrote. cohort.js keeps only catalogue exercises; this copy bounds
   every field again, so what reaches one person's prompt never depends on that filter alone. */
function cleanCohort(c: unknown) {
  if (!isRecord(c)) return null;
  const spw = asRecord(c.sessionsPerWeek);
  return {
    unit: word(c.unit, 8),
    people: num(c.people) ?? null,
    sessionsPerWeek: { median: num(spw.median) ?? null, you: num(spw.you) ?? null },
    exercises: rows(c.exercises).map(x => ({
      id: ident(x.id), name: word(x.name, NAME_MAX), median: num(x.median) ?? null, you: num(x.you) ?? null
    }))
  };
}

/* ---------- one workout, for a debrief ---------- */
export function findWorkout(S: Row, workoutId: unknown) {
  const all = workoutRows(S.workouts);
  return (typeof workoutId === 'string' && workoutId && all.find(w => w.id === workoutId)) || all[all.length - 1] || null;
}
/** The little a debrief's card needs to name the session: id, date, name and four numbers. */
export function workoutMeta(S: Row, workoutId: unknown) {
  const w = findWorkout(S, workoutId);
  if (!w) return null;
  let vol = 0;
  let sets = 0;
  entriesOf(w).forEach(en => setsOf(en).forEach(s => {
    if (!s.done || isWarmupSet(s)) return;
    sets++;
    vol += Number(s.w || 0) * Number(s.r || 0);
  }));
  return {
    id: ident(w.id) || null, d: w.d, name: typeof w.name === 'string' ? w.name || null : null,
    minutes: w.end && w.start ? Math.round((Number(w.end) - Number(w.start)) / 60000) : null,
    vol: typeof w.vol === 'number' && Number.isFinite(w.vol) ? Math.round(w.vol) : Math.round(vol),
    sets, prs: list(w.prs).length
  };
}

/**
 * Build a job payload.
 *
 * @param {object} S      the profile's synced state
 * @param {object} opts   { handle, kind, intake?, note?, refine?, previous?, workoutId?, cohort? }
 *
 * `handle` is the opaque per-profile pseudonym the payload carries instead of a uid. It is
 * supplied rather than derived: the server keys an HMAC on its instance secret
 * (api/coach/handle.ts). It is 16 characters and never the uid.
 */
export const TASKS = ['create', 'review', 'debrief', 'ask', 'adapt'];
// Why someone asks the Coach about an exercise in the middle of a workout (the `adapt` job).
export const ADAPT_REASONS = ['pain', 'busy', 'short', 'great', 'tired', 'other'];
export const ADAPT_RECENT = 3;

interface BuildOptions {
  handle?: unknown;
  kind?: unknown;
  now?: unknown;
  intake?: unknown;
  note?: unknown;
  refine?: unknown;
  previous?: unknown;
  workoutId?: unknown;
  today?: unknown;
  routines?: unknown;
  focus?: unknown;
  cohort?: unknown;
  web?: unknown;
  lang?: unknown;
}

type FullWorkout = ReturnType<typeof cleanWorkout>;
type CompactWorkout = ReturnType<typeof compactWorkout>;
type Today = NonNullable<ReturnType<typeof cleanToday>>;
type FullEntry = FullWorkout['entries'][number];
type CompactEntry = CompactWorkout['entries'][number];
type WorkoutSummary = Omit<FullWorkout, 'entries'> & {
  compact?: true;
  entries: (Pick<FullEntry, 'id' | 'name'> & {
    target?: FullEntry['target'] | CompactEntry['target'];
    sets?: FullEntry['sets'];
    done?: CompactEntry['done'];
    top?: CompactEntry['top'];
  })[];
};
type Payload = {
  coach_contract: number;
  task: string;
  meta: {
    profile: string;
    lang: string;
    unit: string;
    effortScale: ReturnType<typeof effortOf>;
    warmups: 'compounds' | 'all' | 'off';
    today: string;
    web?: boolean;
  };
  coachProfile: ReturnType<typeof cleanProfile> | null;
  plan: ReturnType<typeof cleanPlan>;
  muscles?: ReturnType<typeof muscleLoad>;
  gym?: ReturnType<typeof gymOf>;
  challenges?: ReturnType<typeof challengesOf>;
  records?: ReturnType<typeof recordsOf>;
  measurements?: ReturnType<typeof measurementsOf>;
  health?: ReturnType<typeof healthOf>;
  rotation?: ReturnType<typeof rotationOf>;
  machines?: ReturnType<typeof gymMachines>;
  noDumbbells?: boolean;
  previouslyDeclined?: { type: string | null; why: string }[];
  session?: (FullWorkout & { id: ReturnType<typeof ident> }) | null;
  previous?: FullWorkout[];
  aggregates?: ReturnType<typeof aggregates>;
  bodyweight?: ReturnType<typeof dailyOf> & { goal: ReturnType<typeof num> | null; series: ReturnType<typeof weighIns> };
  cohort?: ReturnType<typeof cleanCohort>;
  question?: string;
  window?: { from?: string | null; to?: string | null; workouts: WorkoutSummary[] };
  today?: (Omit<Today, 'entries'> & { entries: (Today['entries'][number] & { i?: number })[] }) | null;
  library?: ReturnType<typeof librarySlice>;
  routineLibrary?: ReturnType<typeof cleanHits>;
  focus?: { entry: number; exId: ReturnType<typeof ident>; name: string | null; reason: string } | null;
  userNote?: string;
  history?: { sessions: number; since: string | null; workingWeights: { id: ReturnType<typeof ident>; name: string | null; best: number }[] };
  refine?: { text: string; previous: unknown };
  conversation?: ReturnType<typeof conversation>;
};

export function build(S: Row, opts: BuildOptions = {}) {
  if (typeof opts.handle !== 'string' || !opts.handle) throw new Error('payload.build: opts.handle is required');
  const coach = asRecord(S.coach);
  const profile = opts.intake || coach.profile || null;
  // The one clock the payload reads, so a test can pin it.
  const now = typeof opts.now === 'number' && Number.isFinite(opts.now) ? opts.now : Date.now();
  const p: Payload = {
    coach_contract: CONTRACT,
    task: TASKS.find(kind => kind === opts.kind) ?? 'create',
    meta: {
      profile: opts.handle,
      lang: 'en',
      // A short code in any real state; cut anyway, since the state is the client's.
      unit: word(S.unit, 8) || 'kg',
      effortScale: effortOf(S),
      // Settings → Workout → Automatic warm-ups, what a slot without a choice of its own follows.
      warmups: S.warmupAuto === 'compounds' || S.warmupAuto === 'all' ? S.warmupAuto : 'off',
      today: iso(new Date(now)),
      // The provider can search the web for this answer (a chat question with research on).
      ...(opts.web === true && opts.kind === 'ask' ? { web: true } : {})
    },
    coachProfile: isRecord(profile) ? cleanProfile(profile) : null,
    plan: cleanPlan(S, now)
  };
  // The newer picture (core/context.js): weekly sets and recovery per muscle, the active gym's
  // loading, this month's challenges. Each only when there is something in it; a debrief reads
  // one session and gets none of it.
  if (opts.kind !== 'debrief') {
    const muscles = muscleLoad(S, now);
    if (muscles.length && opts.kind !== 'create') p.muscles = muscles;
    const gym = gymOf(S);
    if (gym) p.gym = gym;
    const challenges = opts.kind === 'review' || opts.kind === 'ask' ? challengesOf(S, now) : null;
    if (challenges) p.challenges = challenges;
  }
  // The switchable categories (core/categories.js OPTIONAL_CATEGORIES): strength trends, body
  // measurements and, only when switched on, health. A review and a question read them; the loop
  // order goes along with the plan.
  if (opts.kind === 'review' || opts.kind === 'ask') {
    const share = shareOf({ coach: { share: asRecord(coach.share) } });
    if (share.records) { const r = recordsOf(S, now); if (r.length) p.records = r; }
    if (share.measurements) { const m = measurementsOf(S, now); if (m.length) p.measurements = m; }
    if (share.health) { const h = healthOf(S, now); if (h) p.health = h; }
    const rot = rotationOf(S);
    if (rot) p.rotation = rot;
  }
  // Someone who set up a home gym under Settings → Equipment and left the Coach's own equipment
  // question empty was handed the whole catalogue, leverage machines and all. The profile they
  // are filtering the app with is the better answer than "everything".
  if (p.coachProfile && !p.coachProfile.equipment.length) {
    p.coachProfile.equipment = cleanProfile({ equipment: activeEquipment(S) }).equipment;
  }
  // Owning no dumbbells (the app's switch) wins over an equipment answer that lists them: they go
  // from what the model is told it has, and the validator turns a dumbbell lift away (noDumbbells).
  // The gym's machine list (#923) narrows the machine exercises the same way, in the library slice
  // and in the validator: a leg extension the gym does not have is not proposed.
  const machines = gymMachines(S);
  if (machines) p.machines = machines;
  if (ownsNoDumbbells(S)) {
    p.noDumbbells = true;
    if (p.coachProfile) p.coachProfile.equipment = p.coachProfile.equipment.filter(e => e.toLowerCase() !== 'dumbbell');
  }

  // What the user already turned down, so the Coach does not re-propose it without new
  // evidence (FR-26). Summaries only — the log's full before/after stays on the device.
  // A change to one workout in progress (`adapt`) turned down is about that day, not the plan.
  const declined = rows(coach.log).filter(e => e && e.kind !== 'adapt')
    // `why` was the Coach's own sentence, but it comes back from the synced state, which the
    // client writes; it is cut at the length the intake allows a note.
    .flatMap(e => rows(e.decisions).filter(d => d.status === 'rejected').map(d => ({ type: word(d.type, PROFILE_WORD_MAX), why: text(d.why, PROFILE_TEXT_MAX.notes) })))
    .slice(-15);
  if (declined.length) p.previouslyDeclined = declined;

  if (opts.kind === 'debrief') {
    // One session, read closely: the workout itself, the last few times the same routine was
    // trained, and the stall picture for the exercises in it. No library — a debrief changes
    // nothing and names nothing new.
    const w = findWorkout(S, opts.workoutId);
    if (w) {
      const all = workoutRows(S.workouts);
      const idx = all.indexOf(w);
      const previous = all.slice(0, idx).filter(x => x.name && x.name === w.name).slice(-3);
      p.session = { id: ident(w.id) || null, ...cleanWorkout(w) };
      p.previous = previous.map(cleanWorkout);
      const inSession = new Set(entriesOf(w).map(en => ident(en.id)));
      const agg = aggregates(S, [w]);
      p.aggregates = { ...agg, exercises: agg.exercises.filter(e => inSession.has(e.id)) };
      // The four weeks before the session. A session whose date does not parse has no "before",
      // and used to throw here instead.
      const on = day(w.d);
      const since = new Date(on + 'T12:00:00');
      since.setDate(since.getDate() - 28);
      const dated = !!on && Number.isFinite(since.getTime());
      p.bodyweight = { goal: num(S.targetW) ?? null, ...dailyOf(S), series: dated ? weighIns(S, iso(since), on) : [] };
    } else {
      p.session = null;
      p.previous = [];
    }
    if (opts.cohort) p.cohort = cleanCohort(opts.cohort);
  } else if (opts.kind === 'ask') {
    // A question in the chat: the recent sessions (the newest in full), the stalls, and the
    // session running now when the app sent it.
    p.question = String(opts.note || '').slice(0, MAX_NOTE_CHARS);
    const workouts = workoutRows(S.workouts).slice(-ASK_SESSIONS);
    const detailFrom = Math.max(0, workouts.length - FULL_DETAIL_SESSIONS);
    p.window = {
      from: day(workouts[0]?.d),
      to: day(workouts[workouts.length - 1]?.d),
      workouts: workouts.map((w, i) => (i >= detailFrom ? cleanWorkout(w) : compactWorkout(w)))
    };
    p.aggregates = aggregates(S, workouts);
    const today = cleanToday(opts.today);
    if (today) p.today = today;
    // Four weeks of weigh-ins. Without them "what do I weigh?" got "I don't know your weight"
    // while Home showed it (Discord, becory).
    const since = new Date(now);
    since.setDate(since.getDate() - 28);
    p.bodyweight = { goal: num(S.targetW) ?? null, ...dailyOf(S), series: weighIns(S, iso(since), null) };
    // What the Coach may do from the chat (core/ask-actions.js) names exercises by id, so the
    // question gets a library slice, leaning to what the question names. "Only bodyweight" narrows
    // it to exercises that need nothing.
    const eq = asksForBodyweight(opts.note) ? ['body weight'] : p.coachProfile?.equipment;
    p.library = librarySlice(S, eq, { keep: trainedIds(S, workouts), max: ASK_LIBRARY, focus: focusTexts(p.coachProfile, opts.note) });
    // Routines from the library (core/routine-library.js) the app found for this question.
    const hits = cleanHits(opts.routines);
    if (hits.length) p.routineLibrary = hits;
  } else if (opts.kind === 'adapt') {
    // An exercise in the workout running now, and why it needs a rethink: pain, a busy rack, a
    // short day, feeling great. The session as it stands (each entry with its index, so a change
    // can name exactly which one), the last few sessions for the usual loads, and candidates
    // like the exercise asked about (same muscle first) to swap to. The server never holds the
    // running session; the app sends it, bounded here like a logged one.
    const today = cleanToday(opts.today);
    p.today = today && { ...today, entries: today.entries.map((en, i) => ({ i, ...en })) };
    const focus = asRecord(opts.focus);
    const at = typeof focus.entry === 'number' && Number.isInteger(focus.entry) ? focus.entry : -1;
    const entry = today && at >= 0 ? today.entries[at] : null;
    p.focus = entry ? {
      entry: at, exId: entry.id, name: entry.name,
      reason: ADAPT_REASONS.find(reason => reason === focus.reason) ?? 'other'
    } : null;
    if (opts.note) p.userNote = String(opts.note).slice(0, MAX_NOTE_CHARS);
    const recent = workoutRows(S.workouts).slice(-ADAPT_RECENT);
    p.window = { workouts: recent.map(compactWorkout) };
    p.library = swapSlice(S, p.coachProfile?.equipment?.length ? p.coachProfile.equipment : (p.gym?.equipment || []), typeof entry?.id === 'string' ? entry.id : undefined, {
      keep: (today?.entries ?? []).map(en => en.id).filter((id): id is string => typeof id === 'string'), max: 36
    });
  } else if (opts.kind === 'review') {
    const workouts = reviewWindow(S, at(coach.lastReview, 'at'));
    const detailFrom = Math.max(0, workouts.length - FULL_DETAIL_SESSIONS);
    p.window = {
      from: day(workouts[0]?.d),
      to: day(workouts[workouts.length - 1]?.d),
      workouts: workouts.map((w, i) => (i >= detailFrom ? cleanWorkout(w) : compactWorkout(w)))
    };
    p.aggregates = aggregates(S, workouts);
    p.bodyweight = { goal: num(S.targetW) ?? null, ...dailyOf(S), series: weighIns(S, p.window.from ?? null, null) };
    if (opts.note) p.userNote = String(opts.note).slice(0, MAX_NOTE_CHARS);
    if (opts.cohort) p.cohort = cleanCohort(opts.cohort);
    // A review names mostly what is already trained; 60 candidates is plenty for a swap. But
    // REVIEW_FRESH of them are always new to the plan, and the body parts the note or the
    // profile names get the bigger share (#829: "more core" offered four ab exercises).
    p.library = librarySlice(S, p.coachProfile?.equipment, { keep: trainedIds(S, workouts), max: 60, fresh: REVIEW_FRESH, focus: focusTexts(p.coachProfile, opts.note) });
  } else {
    p.library = librarySlice(S, p.coachProfile?.equipment, { keep: trainedIds(S, rows(S.workouts)), focus: focusTexts(p.coachProfile, opts.refine) });
    // Creation for a returning user: what they have actually handled, so proposed baselines
    // start from evidence rather than optimism (B2/FR-20).
    const best: Record<string, number> = {};
    rows(S.workouts).forEach(w => entriesOf(w).forEach(en => {
      const id = typeof en.id === 'string' || typeof en.id === 'number' ? String(en.id) : undefined;
      if (id === undefined) return;
      setsOf(en).forEach(s => {
        const weight = Number(s.w);
        if (s.done && weight > 0 && !isWarmupSet(s)) best[id] = Math.max(best[id] || 0, weight);
      });
    }));
    if (Object.keys(best).length) {
      p.history = {
        sessions: list(S.workouts).length,
        since: day(at(list(S.workouts)[0], 'd')),
        workingWeights: Object.entries(best).map(([id, w]) => ({ id: ident(id), name: exerciseName(id), best: w }))
      };
    }
    if (opts.refine && opts.previous) {
      p.refine = { text: String(opts.refine).slice(0, MAX_NOTE_CHARS), previous: opts.previous };
    } else if (opts.refine) {
      // "Refine" with nothing to refine: the first plan failed, or was dismissed, and the
      // person typed what they want instead. That is a fresh plan with a note, not a
      // revision of a plan that does not exist — refine.md would be reading `previous: null`.
      p.userNote = String(opts.refine).slice(0, MAX_NOTE_CHARS);
    }
  }
  if (opts.kind !== 'debrief' && opts.kind !== 'adapt') {
    const said = conversation(coach, [opts.note, opts.refine]);
    if (said.length) p.conversation = said;
  }
  return p;
}

// The last few lines of the chat, so "shorter, like last time" has something to point at.
// The user's own lines (data, never instruction — common.md rule 3) and the Coach's earlier
// verdicts; never proposals, errors or the intake card, which travel in their own fields or
// are noise. Six bounded lines: a verdict often puts its suggested replacement after the
// training summary, so 240 characters lost what "swap it for what you suggested" referred to.
// Keep enough of that answer to resolve the reference, not a transcript to argue
// with. The message being sent right now rides in userNote/refine, so it is left out here.
export const CONVERSATION_LINES = 6;
export const CONVERSATION_CHARS = 1200;
function conversation(coach: Row, current: unknown[]) {
  const now = new Set((current || []).filter(Boolean).map(x => String(x).trim()));
  return rows(coach.chat)
    .filter((m): m is Row & { text: string } => typeof m.text === 'string' && !!m.text.trim()
      && ((m.role === 'user' && m.kind === 'text') || (m.role === 'coach' && (m.kind === 'nochange' || m.kind === 'text'))))
    .filter(m => !(m.role === 'user' && now.has(m.text.trim())))
    .slice(-CONVERSATION_LINES)
    .map(m => ({ who: m.role === 'user' ? 'user' : 'coach', text: m.text.trim().slice(0, CONVERSATION_CHARS) }));
}
