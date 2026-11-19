// The AI Coach, on the client side: everything that decides what a proposal *does* to a plan.
//
// The server produces proposals; it never writes into your state. Applying one is ordinary
// local editing — snapshot, mutate the draft, log — which is what makes it work offline, sync
// like every other change, and stay reversible without the server knowing anything about it.
//
// Every function here is pure over a draft state `s` (call them inside store.update), so the
// interesting parts are testable without a browser, a server or an AI account. That matters
// more here than elsewhere in the app: this is the code that edits a plan on the strength of
// something a language model said, and "it looked right on my phone" is not a standard.
//
// The screens that call it arrive in PR 4. Nothing in this file needs one to be tested, which
// is the point of it being separate from them.

import { EXIDX, canonicalExId } from './exercises.ts'
import { modeOf, isBw, isPerSide, cleanupSg } from './history.ts'
import { uid, todayISO, DAYN } from './format.ts'
import { mergePlan } from './plan-share.ts'
import { deleteRoutine } from './routines.ts'
import { POLICIES, POLICY_NAME, POLICY_DESC } from './progression.ts'
import { newProgramme, programmeById, saveProgramme, normalizeProgramme } from './programmes.ts'
import { cleanOwnRow, ownRowsLine } from './warmup-ramp.ts'
import { snapshotKey } from './sync-merge.ts'
import { scheduleModeOf, startNewPass } from './rotation.ts'
import { queueOf } from './queue.ts'
import type {
  AppState,
  CoachLogEntry,
  CoachNamespace,
  CoachProfile,
  CoachSnapshot,
  OwnWarmupRow,
  Programme,
  ProgrammeWeek,
  ProgressionPolicy,
  Routine,
  RoutineSlot,
} from './domain-types.ts'
import type { CoachProposalEvidence } from '../generated/models/index.ts'
import type { CanonicalPlan } from '../../../packages/shared/src/coach/plan-hash.ts'

/** What a change is about: a routine, one of its exercises, a weekday or a programme. */
export interface ChangeTarget {
  routineId?: string
  exId?: string
  weekday?: number
  programmeId?: string
}
/** Where a change stands on the review screen. */
export type ChangeStatus = 'proposed' | 'stale' | 'accepted' | 'rejected' | (string & {})

/**
 * The object form of a change's `after` (add-exercise, swap-exercise, cardio, superset,
 * add-routine, warmup, programme). Server-validated (api/coach/core/validate.ts validateReview).
 */
export interface ChangeAfter {
  id?: string
  sets?: number
  reps?: number
  sec?: number
  min?: number
  speed?: number
  weight?: number
  mode?: string
  prog?: string
  repsMin?: number
  repsMax?: number
  setsMax?: number
  bodyweight?: boolean | null
  side?: boolean
  position?: number
  link?: boolean
  with?: string
  name?: string
  emoji?: string
  ex?: ChangeAfter[]
  rows?: OwnWarmupRow[]
  weeks?: ProgrammeWeek[]
}

/** One change of a review's change-set. `before`/`after` depend on the type. */
export interface ReviewChange {
  id: string
  type: string
  why?: string
  target?: ChangeTarget | null
  before?: unknown
  after?: unknown
  routineName?: string | null
  status?: ChangeStatus
}

/** An exercise of a created plan's routine (the server's bundle; validatePlan). */
export interface BundleSlot {
  id?: string
  sets?: number
  mode?: string
  reps?: number
  sec?: number
  min?: number
  weight?: number
  why?: unknown
  note?: unknown
  subs?: unknown
  name?: unknown
  [key: string]: unknown
}
/** A routine of a created plan. */
export interface BundleRoutine {
  id?: string
  name?: string
  emoji?: string
  why?: string
  ex: BundleSlot[]
  [key: string]: unknown
}
/** A created plan (a `create` job's bundle), the shape of a plan file. */
export interface PlanBundle {
  name?: string
  summary?: string
  week?: Record<string, unknown>
  routines: BundleRoutine[]
  customEx?: (Record<string, unknown> | null)[]
  [key: string]: unknown
}

/** A Coach proposal as this file reads it (review, create or debrief). */
export interface CoachProposalLike {
  id?: string
  kind?: string
  planHash?: string
  summary?: string
  changes?: ReviewChange[]
  bundle?: PlanBundle
  evidence?: CoachProposalEvidence | null
  notes?: string[]
  iteration?: number
  score?: number
  highlights?: string[]
  watch?: string[]
  nextTime?: string[]
  workout?: unknown
  planMoved?: boolean
}

/** One change as the Coach's log keeps it. */
export interface ChangeDecision {
  id: string
  type: string
  target: ChangeTarget | null
  before: unknown
  after: unknown
  why: string | undefined
  routineName: string | null
  status: ChangeStatus
}

/** A chat line as appendChat takes it (id and time are filled in). */
export type ChatInput = Omit<NonNullable<CoachNamespace['chat']>[number], 'id' | 'at'> & { id?: string; at?: number }

/** The Coach namespace with every list there (coachOf fills it in). */
type CoachDraft = CoachNamespace & { log: CoachLogEntry[]; snapshots: CoachSnapshot[] }

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
// The object form of `after`; anything else reads as no fields at all, as `c.after || {}` did.
// A trust boundary: proposals come from the server's JSON.
const afterOf = (c: ReviewChange): ChangeAfter => (isObj(c.after) ? (c.after as ChangeAfter) : {})
const POLICY_IDS: readonly string[] = POLICIES
const isPolicy = (v: unknown): v is ProgressionPolicy => typeof v === 'string' && POLICY_IDS.includes(v)
// A scalar `after` the server validated; anything else is a broken proposal, refused whole.
function afterNum(c: ReviewChange): number {
  if (typeof c.after !== 'number') throw new Error('bad change')
  return c.after
}
function afterPolicy(c: ReviewChange): ProgressionPolicy {
  if (!isPolicy(c.after)) throw new Error('bad change')
  return c.after
}
// A weekday's value as a list: a legacy bare string and a one-element list read the same.
function listOf<T>(v: T | readonly T[] | null | undefined): T[] {
  return v == null ? [] : Array.isArray(v) ? [...v] : [v as T]
}

// Bumping this re-prompts everyone: it means what we share, or who we share it with, changed.
// 2: the training line names the session notes, which the payload carries and version 1 never
// mentioned. 3 (coach-146): strength trends and body measurements join, each switchable, and
// health is offered, off until switched on.
export const CONSENT_VERSION = 3

// Bounds. The whole state has to stay inside the server's 5 MB body limit, and a Coach log
// that grows forever is exactly the kind of thing that eats it invisibly. Worst case here is
// ~75 KB; the namespace guard is the backstop for the case nobody predicted.
export const SNAPSHOT_MAX = 3
export const LOG_MAX = 50
export const CHAT_MAX = 40
const TIMINGS_MAX = 5
const NAMESPACE_MAX = 256 * 1024

export const emptyCoach = (): CoachNamespace & { log: CoachLogEntry[]; snapshots: CoachSnapshot[] } => ({
  consent: null,
  profile: null,
  cadence: 'off',
  lastReview: null,
  log: [],
  snapshots: [],
  // The conversation as the user saw it (views/CoachChat.jsx): their messages, and what the
  // Coach did with them. Short, synced, and trimmed with the log — the proposal itself lives
  // server-side until it is applied or dismissed.
  chat: [],
  // How long the last few jobs took, so the typing bubble can say "usually about 2 minutes".
  timings: [],
})
const coachOf = (s: AppState): CoachDraft => {
  const c = s.coach || emptyCoach()
  const draft: CoachDraft = Object.assign(c, { log: c.log || [], snapshots: c.snapshots || [] })
  s.coach = draft
  return draft
}

/* ============================ gating ============================ */

// One predicate, one place. Every Coach entry point in the UI is behind it, which is what
// makes "an instance with no provider is byte-identical to before" a claim worth testing.
//
// The demo build is the one exception, and it is deliberate: it has no backend and no
// account, but it does have a canned provider, and hiding the app's most interesting feature
// from the page people are sent to look at it on would be a strange choice.
export const coachAvailable = (
  config: { coach?: { enabled?: boolean } | null } | null | undefined,
  user: unknown,
  { demo }: { demo?: boolean } = {},
): boolean =>
  demo ? true : !!(config?.coach?.enabled && user)

// What each data category means, in the user's words. Rendered from the same list the payload
// builder uses (api/coach/core/categories.js), so the screen cannot promise less than leaves.
// Each entry returns [title, detail].
export const CATEGORY_TEXT: Record<string, () => [string, string]> = {
  plan: () => [
    'Your plan',
    'Routines, exercises, sets and reps, warm-ups, programmes, your weekly schedule, progression settings and what your gym can load.',
  ],
  training: () => [
    'Your logged training',
    'Sets you logged in the review window: weights, reps, times, effort ratings, how long sessions took, and your session notes.',
  ],
  bodyweight: () => ['Body weight', 'Weigh-ins from the same window, and your goal weight if you set one.'],
  profile: () => [
    'What you tell the Coach',
    'Your intake answers, including any limitations or injuries you describe.',
  ],
  prefs: () => ['A few preferences', 'Your unit, your language and which effort scale you log.'],
}
// The categories each person switches on or off (api/coach/core/categories.js OPTIONAL_CATEGORIES).
export const OPTIONAL_TEXT: Record<string, () => [string, string]> = {
  records: () => ['Strength trends', 'Estimated one-rep maxes of your main lifts over the last twelve weeks.'],
  measurements: () => ['Body measurements', 'Your latest measurements and the ones from about eight weeks before.'],
  health: () => [
    'Health and how you feel',
    'Daily check-ins, sleep, resting heart rate, HRV and steps from your phone, and blood pressure. Off until you switch it on.',
  ],
}
export const hasConsent = (S: AppState | null | undefined): boolean =>
  !!S?.coach?.consent?.agreedAt && S.coach.consent.version === CONSENT_VERSION

/* ============================ plan fingerprint ============================ */

/**
 * Mirror of `canonicalPlan` in api/coach/payload.js — field for field, including the rule
 * that every absent value is written out as a zero so "no weight" and "0 kg" cannot hash
 * apart, and that `bodyweight`/`side` are *resolved* against the catalogue rather than copied,
 * so a plan that says nothing and an exercise the dataset already calls bodyweight hash the
 * same. If you change one, change both; coach.test.ts checks them against shared fixtures.
 */
export function canonicalPlan(S: AppState): CanonicalPlan {
  return {
    routines: (S.routines || []).map((r) => ({
      id: r.id,
      name: r.name || '',
      prog: r.prog || '',
      ex: (r.ex || []).map((e) => {
        const mode = modeOf(e)
        return {
          id: e.id,
          mode,
          sets: e.sets || 0,
          reps: mode === 'reps' ? e.reps || 0 : 0,
          sec: mode === 'time' ? e.sec || 0 : 0,
          min: mode === 'cardio' ? e.min || 0 : 0,
          speed: mode === 'cardio' ? e.speed || 0 : 0,
          weight: mode === 'cardio' ? 0 : e.weight || 0,
          prog: e.prog || '',
          inc: e.inc || 0,
          repsMin: e.repsMin || 0,
          repsMax: e.repsMax || 0,
          bodyweight: isBw(e),
          side: isPerSide(e),
          sg: e.sg || '',
        }
      }),
    })),
    // A weekday holds a routine-id list now. `[].concat` folds a legacy bare string and a
    // one-element list to the same shape, so their fingerprint is identical — no false-stale
    // storm on the first load after the upgrade. `?.length` keeps a stray `[]` out. Insertion
    // order is preserved and never sorted (it is the merge order).
    week: Object.fromEntries(
      [1, 2, 3, 4, 5, 6, 0].filter((d) => S.week?.[d]?.length).map((d) => [d, listOf(S.week?.[d])]),
    ),
  }
}

import { hashPlan } from '../../../packages/shared/src/coach/plan-hash.ts'
export { hashPlan }
export const planHash = (S: AppState): string => hashPlan(canonicalPlan(S))

/* ============================ staleness ============================ */

const findRoutine = (S: AppState, id: string | undefined): Routine | null => (S.routines || []).find((r) => r.id === id) || null
const findEx = (routine: Routine | null | undefined, id: string | undefined): RoutineSlot | null =>
  (routine?.ex || []).find((e) => e.id === id) || null

// The Coach reads a routine's name cut at 80 characters (NAME_MAX in api/coach/core/payload.ts),
// and the server copies that cut name into a rename's `before`. Compared whole, a longer name
// never matched, and every rename of it was shown as already overtaken by an edit. Not imported
// from payload.ts, which would pull the exercise catalogue into the main bundle; coach.test.ts
// pins the two together.
export const ROUTINE_NAME_SEEN = 80

/** The plan's current value for whatever a change is about — what `before` is checked against. */
export function currentValue(S: AppState, change: ReviewChange): unknown {
  const r = findRoutine(S, change.target?.routineId)
  const e = change.target?.exId ? findEx(r, change.target.exId) : null
  switch (change.type) {
    case 'sets':
      return e?.sets ?? null
    case 'reps':
      return e?.reps ?? null
    case 'repsMin':
      return e?.repsMin ?? null
    case 'repsMax':
      return e?.repsMax ?? null
    case 'sec':
      return e?.sec ?? null
    case 'inc':
      return e?.inc ?? null
    case 'exercise-prog':
      return e?.prog ?? null
    case 'routine-prog':
      return r?.prog ?? null
    case 'rename-routine':
      return r?.name == null ? null : String(r.name).slice(0, ROUTINE_NAME_SEEN)
    case 'week':
      return listOf(change.target?.weekday == null ? undefined : S.week?.[change.target.weekday]) // routine-id list; [] = rest
    case 'warmup':
      return e?.warmup ?? null
    default:
      return undefined // structural changes have no single scalar to compare
  }
}

/**
 * Mark what can no longer be applied. Two independent checks, because they fail differently:
 * the whole proposal is stale when the plan has moved since it was computed, and an individual
 * change is stale when the thing it names is gone or has already been changed by hand.
 *
 * A stale change is disabled, never silently skipped — someone who edited their plan on
 * another device should be told why the suggestion is greyed out.
 */
export function markStale<P extends CoachProposalLike | null | undefined>(
  proposal: P,
  S: AppState,
): P extends null | undefined ? P : P & { planMoved: boolean; changes: ReviewChange[] }
export function markStale(
  proposal: CoachProposalLike | null | undefined,
  S: AppState,
): (CoachProposalLike & { planMoved: boolean; changes: ReviewChange[] }) | null | undefined {
  if (!proposal) return proposal
  const planMoved = !!proposal.planHash && proposal.planHash !== planHash(S)
  const changes = (proposal.changes || []).map((c): ReviewChange => {
    const r = c.target?.routineId ? findRoutine(S, c.target.routineId) : null
    let stale = false
    // A programme names no routine: a revision is stale once the programme it revises is gone.
    if (c.type === 'programme') stale = !!c.target?.programmeId && !programmeById(S, c.target.programmeId)
    else if (c.type !== 'add-routine' && c.type !== 'week' && !r) stale = true
    else if (c.target?.exId && !findEx(r, c.target.exId)) stale = true
    else if (c.type === 'week') {
      // The day's value is a routine-id list; `before` may be a list (a combined day) or a
      // legacy bare string. Compare by canonical join so order matters but shape does not.
      const join = (v: unknown): string => listOf(v).join('+')
      if (c.before != null && join(currentValue(S, c)) !== join(c.before)) stale = true
    } else {
      const cur = currentValue(S, c)
      // `before` is what the Coach saw. If the live plan disagrees, someone has already
      // changed it — applying would silently overwrite their edit with a stale premise.
      if (cur !== undefined && c.before != null && cur !== c.before && cur !== null) stale = true
    }
    return { ...c, status: stale ? 'stale' : c.status === 'stale' ? 'proposed' : c.status || 'proposed' }
  })
  return { ...proposal, planMoved, changes }
}
export const applicable = (proposal: CoachProposalLike | null | undefined): ReviewChange[] => (proposal?.changes || []).filter((c) => c.status !== 'stale')

/* ============================ validation ============================ */

/** Client-side mirror of the server's gate — the plan must survive a bad day at either end. */
export function validateProposal(p: unknown): true {
  if (!p || typeof p !== 'object') throw new Error('That proposal can’t be read.')
  if (!isObj(p)) throw new Error('That proposal can’t be read.')
  if (p.bundle) {
    const routines = isObj(p.bundle) ? p.bundle.routines : undefined
    if (!Array.isArray(routines) || !routines.length) throw new Error('That proposal can’t be read.')
    // The server rejects a routine with no exercises; so must this, or an empty one is appended,
    // gets scheduled, and "start today's session" opens a workout with nothing in it.
    for (const r of routines) {
      const ex: unknown = isObj(r) ? r.ex : undefined
      if (!Array.isArray(ex) || !ex.length) throw new Error('That proposal can’t be read.')
    }
    return true
  }
  if (!Array.isArray(p.changes)) throw new Error('That proposal can’t be read.')
  for (const c of p.changes) {
    if (!isObj(c) || typeof c.type !== 'string' || !Object.hasOwn(CHANGE_APPLY, c.type))
      throw new Error('That proposal can’t be read.')
  }
  return true
}

/* ============================ snapshots & revert ============================ */

// A deep copy through JSON, of a value this file just read from the state (so the same type back).
const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o))

/**
 * Remember the `dayPlan` entries an apply step deleted, on the snapshot that will undo it.
 *
 * A patch, not a clone: `dayPlan` holds every date the user ever rescheduled, and three copies
 * of it in the snapshot ring would crowd real snapshots out of the 256 KB namespace budget that
 * `trim()` enforces. The first value recorded for a date wins — that is the pre-apply one.
 */
function recordDayPlanDrops(s: AppState, dropped: Record<string, string | string[]> | null | undefined): void {
  if (!dropped || !Object.keys(dropped).length) return
  const snaps = coachOf(s).snapshots
  const snap = snaps[snaps.length - 1]
  if (!snap) return
  snap.dayPlanRestore = { ...dropped, ...(snap.dayPlanRestore || {}) }
}

/**
 * Drop per-date reschedules from `iso` onwards.
 *
 * A created plan replaces the whole week, so overrides made against the old one are no longer
 * about anything: `'rest'` would hide a session the new plan schedules, and a routine id wins
 * over the new week on that day. Past dates stay — those are history, not intent.
 */
function sweepDayPlan(s: AppState, fromIso: string): void {
  const dropped: Record<string, string | string[]> = {}
  const plan = s.dayPlan || {}
  Object.keys(plan).forEach((iso) => {
    const v = plan[iso]
    if (iso >= fromIso && v !== undefined) {
      dropped[iso] = v
      delete plan[iso]
    }
  })
  recordDayPlanDrops(s, dropped)
}

/** Snapshot `{routines, week}` before touching either. The unit of revert (FR-30/31). */
export function pushSnapshot(s: AppState, proposalId: string | null | undefined, label: string): void {
  const c = coachOf(s)
  c.snapshots = [
    ...c.snapshots,
    {
      at: Date.now(),
      proposalId: proposalId || null,
      label: label || '',
      routines: clone(s.routines || []),
      week: clone(s.week || {}),
    },
  ].slice(-SNAPSHOT_MAX)
  trim(s)
}

/**
 * Put the plan back the way it was before the last applied change-set.
 *
 * Workouts are untouched, and that is not an oversight: the log is what happened. Reverting a
 * plan re-derives every future target from that same history, which is exactly what the
 * progression engine does anyway.
 */
export function revertLast(s: AppState): boolean {
  const c = coachOf(s)
  const snap = c.snapshots.pop()
  if (!snap) return false
  s.routines = clone(snap.routines)
  s.week = clone(snap.week)
  // Snapshots taken before this field existed have nothing to put back.
  if (snap.dayPlanRestore) Object.assign((s.dayPlan ??= {}), snap.dayPlanRestore)
  // A created plan that took over the rotation (useInRotation) gives the old loop and its pass back.
  if (snap.rotationRestore) {
    s.rotation = clone(snap.rotationRestore.rotation)
    s.queue = clone(snap.rotationRestore.queue)
  }
  // A programme the Coach wrote goes away again, one it revised gets its weeks back.
  if (snap.programmeRestore?.id) {
    const { id, prev } = snap.programmeRestore
    const all: Record<string, Programme> = { ...(s.programmes && typeof s.programmes === 'object' ? s.programmes : {}) }
    if (prev) all[id] = clone(prev)
    else if (s.programme?.id !== id) delete all[id]
    s.programmes = all
  }
  // Which snapshot this used (`snap`): the sync merge keeps it off the ring when another device's
  // copy still holds it, so the same Undo is not offered twice (lib/sync-merge.js mergeCoach).
  appendLog(s, {
    kind: 'revert',
    at: Date.now(),
    proposalId: snap.proposalId,
    snap: snapshotKey(snap),
    summary: 'Reverted the last Coach changes.',
  })
  return true
}
export const canRevert = (S: AppState | null | undefined): boolean => !!(S?.coach?.snapshots || []).length

/* ============================ the log ============================ */

export function appendLog(s: AppState, entry: Omit<CoachLogEntry, 'id'> & { id?: string }): string {
  const c = coachOf(s)
  const e: CoachLogEntry = { ...entry, id: entry.id || uid() }
  c.log = [...c.log, e].slice(-LOG_MAX)
  trim(s)
  return e.id
}
export const logEntry = (S: AppState | null | undefined, id: string): CoachLogEntry | null => (S?.coach?.log || []).find((e) => e.id === id) || null

/**
 * What a created plan looked like, small enough to keep: names, days and prescriptions, no
 * rationale text. The full bundle was merged into the plan already; this is what the chat
 * shows back when someone opens an old proposal months later.
 */
/** What lightBundle keeps of a created plan. */
export interface LightBundle {
  name: string
  summary: string
  week: Record<string, unknown>
  routines: {
    id: string | undefined
    name: string | undefined
    emoji: string
    why: string
    ex: Record<string, unknown>[]
  }[]
}

export function lightBundle(b: PlanBundle | null | undefined): LightBundle | null {
  if (!b) return null
  return {
    name: b.name || '',
    summary: b.summary || '',
    week: { ...(b.week || {}) },
    routines: (b.routines || []).map((r) => ({
      id: r.id,
      name: r.name,
      emoji: r.emoji || '',
      why: r.why || '',
      ex: (r.ex || []).map((e) => ({
        id: e.id,
        sets: e.sets,
        mode: e.mode || 'reps',
        ...(e.reps != null ? { reps: e.reps } : {}),
        ...(e.sec != null ? { sec: e.sec } : {}),
        ...(e.min != null ? { min: e.min } : {}),
        ...(e.weight ? { weight: e.weight } : {}),
        ...(e.why ? { why: String(e.why).slice(0, 200) } : {}),
        // The cue and the backups the routine kept (#1003), so an old proposal still shows them.
        ...(e.note ? { note: String(e.note).slice(0, 300) } : {}),
        ...(Array.isArray(e.subs) && e.subs.length
          ? { subs: e.subs.filter((x: unknown) => typeof x === 'string').slice(0, 3) }
          : {}),
      })),
    })),
  }
}
const decisionOf = (c: ReviewChange, status: ChangeStatus): ChangeDecision => ({
  id: c.id,
  type: c.type,
  target: c.target || null,
  before: c.before ?? null,
  after: c.after ?? null,
  why: c.why,
  routineName: c.routineName || null,
  status,
})

/**
 * Last line of defence for the 5 MB sync body: if the Coach namespace ever outgrows its
 * budget, drop the oldest history rather than let a PUT start failing for reasons nobody
 * would connect to this feature.
 */
function trim(s: AppState): void {
  const c = coachOf(s)
  let guard = 0
  while (JSON.stringify(c).length > NAMESPACE_MAX && guard++ < 60) {
    if (c.chat && c.chat.length > 8) c.chat.shift()
    else if (c.snapshots.length > 1) c.snapshots.shift()
    else if (c.log.length > 1) c.log.shift()
    else break
  }
}

/* ============================ the conversation ============================ */

/**
 * One line of the chat: `{ id, role: 'user'|'coach', kind, text?, at, ref? }`.
 * kinds — user: 'intake' (the questionnaire, rendered from the live profile), 'text';
 *         coach: 'text', 'applied', 'dismissed', 'reverted', 'error', 'nochange'.
 */
export function appendChat(s: AppState, entry: ChatInput): void {
  const c = coachOf(s)
  c.chat = [...(c.chat || []), { ...entry, id: entry.id || uid(), at: entry.at || Date.now() }].slice(-CHAT_MAX)
  trim(s)
}

/** A job just finished: remember how long it took, for the next typing bubble. */
export function recordTiming(s: AppState, ms: number): void {
  if (!(ms > 0)) return
  const c = coachOf(s)
  c.timings = [...(c.timings || []), Math.round(ms)].slice(-TIMINGS_MAX)
}
/**
 * What to promise in the typing bubble. Median of the observed runs, but never slower than
 * the most recent one: after a speed-up (a faster model, a warmed cache) the median drags
 * three old 8-minute runs along, and telling someone "about 8 min" for a one-minute job is
 * worse than being briefly optimistic. A slow outlier still cannot scare anyone — the median
 * wins in that direction.
 */
export function estimateMs(S: AppState | null | undefined): number | null {
  const raw = (S?.coach?.timings || []).filter((n) => n > 0)
  if (!raw.length) return null
  const sorted = [...raw].sort((a, b) => a - b)
  return Math.min(sorted[Math.floor(sorted.length / 2)] ?? Infinity, raw[raw.length - 1] ?? Infinity)
}

// The weekdays the intake pre-selects for each day count (0 = Sunday, as in `week`): the usual
// spread for that many sessions, Mon/Wed/Fri for three, Mon/Tue/Thu/Fri for four.
const DEFAULT_DAYS: number[][] = [[1], [1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6]]

/** The weekdays the intake pre-selects for `count` training days a week, clamped to 1–7. */
export function defaultTrainingDays(count: unknown): number[] {
  const n = Math.round(Number(count ?? 3))
  return [...(DEFAULT_DAYS[Math.min(7, Math.max(1, Number.isFinite(n) ? n : 3)) - 1] ?? [])]
}

/** The questionnaire, as the lines the chat shows back to the user. */
export function profileLines(p: CoachProfile | null | undefined): string[] {
  if (!p) return []
  const goal = ({
    strength: 'Get stronger',
    muscle: 'Build muscle',
    general: 'General fitness',
    fatloss: 'Lose fat',
    endurance: 'Endurance',
  } as Record<string, string>)[p.goal ?? '']
  const exp = (
    { new: 'New to lifting', returning: 'Coming back after a break', regular: 'Training regularly' } as Record<string, string>
  )[p.experience ?? '']
  const lines: string[] = []
  if (goal) lines.push(goal)
  if (exp) lines.push(exp)
  if (p.daysPerWeek) lines.push(p.daysPerWeek === 1 ? '1 day a week' : `${p.daysPerWeek} days a week`)
  if (p.sessionMin) lines.push(`${p.sessionMin} min per session`)
  if (p.equipment?.length) lines.push(p.equipment.join(', '))
  if (p.limitations) lines.push(`Limits: ${p.limitations}`)
  if (p.likes) lines.push(`Likes: ${p.likes}`)
  if (p.dislikes) lines.push(`Avoid: ${p.dislikes}`)
  if (p.notes) lines.push(p.notes)
  return lines
}

/* ============================ applying a created plan ============================ */

/**
 * Accepting a created plan is exactly importing a plan file (FR-18): routines arrive as new
 * ones with fresh ids, existing routines and history are never touched, and the week schedule
 * only moves if you asked it to.
 */
export function applyCreatedPlan(
  s: AppState,
  proposal: CoachProposalLike & { bundle: PlanBundle },
  { schedule }: { schedule?: boolean } = {},
) {
  validateProposal(proposal)
  pushSnapshot(s, proposal.id, 'Before the Coach’s plan')
  const bundle = proposal.bundle
  // The Coach's `why` texts are for the review screen; they have no place in the routine data.
  // A link is never the Coach's to write: validatePlan already drops one from the model's plan,
  // and this drops it again on the way into mergePlan, which would otherwise carry a `url` on a
  // plan's own exercises through to the profile (cleanCustom keeps links for shared plans).
  const stripped = {
    ...bundle,
    routines: bundle.routines.map((r) => ({
      ...r,
      why: undefined,
      ex: r.ex.map((e) => ({ ...e, why: undefined, name: undefined })),
    })),
    customEx: (bundle.customEx || []).map((c) => {
      const { url: _url, media: _media, ...rest } = c || {}
      return rest
    }),
  }
  const merged = mergePlan(s, stripped, { schedule })
  // Only when the week actually moved — with the switch off the old schedule still stands, and
  // so do the reschedules made against it.
  if (schedule) sweepDayPlan(s, todayISO())
  const rotation = !!schedule && useInRotation(s, merged.ids, bundle.name)
  const logId = appendLog(s, {
    kind: 'create',
    at: Date.now(),
    proposalId: proposal.id,
    summary: proposal.summary || '',
    routines: merged.routines,
    iteration: proposal.iteration || 1,
    bundle: lightBundle(bundle),
    scheduled: !!schedule,
    ...(rotation ? { rotation: true } : {}),
  })
  return { ...merged, logId, rotation }
}

/**
 * In rotation mode Home and Plan read the loop, not the week (lib/rotation.js), so a created plan
 * that only set the week never showed up (#778). With the schedule switch on, the loop becomes
 * the plan's routines in the Coach's order and starts over from the first one. The Coach plans a
 * week, not rest days, so the loop has none. The old loop and pass go on the snapshot for Undo.
 * A planner's queue is its writer's (rotation.ts OWNERSHIP) and stays as it is. Returns whether
 * the rotation was set.
 */
function useInRotation(s: AppState, ids: string[] | null | undefined, name: string | undefined): boolean {
  if (scheduleModeOf(s) !== 'rotation' || !ids?.length) return false
  const q = queueOf(s)
  if (q && (!s.rotation || q.rotationId !== s.rotation.id)) return false
  const snap = coachOf(s).snapshots.at(-1)
  if (snap) snap.rotationRestore = { rotation: clone(s.rotation ?? null), queue: clone(s.queue ?? null) }
  s.rotation = { id: s.rotation?.id ?? uid(), sequence: [...ids], label: name || s.rotation?.label || '', at: 0 }
  startNewPass(s)
  return true
}

/* ============================ applying a change-set ============================ */

// One implementation per allowed type. The object is the closed list on this side of the
// wire: a type with no entry here cannot be applied, whatever the server let through.
type ChangeApply = (s: AppState, c: ReviewChange) => void

const CHANGE_APPLY: Record<string, ChangeApply> = {
  'add-exercise': (s, c) => {
    const r = need(findRoutine(s, c.target?.routineId))
    const a = afterOf(c)
    // A drawing's id the Coach may have picked up names the exercise it draws.
    const e: RoutineSlot = { id: canonicalExId(a.id) ?? '', sets: a.sets || 3, mode: a.mode || 'reps' }
    if (e.mode === 'cardio') {
      e.min = a.min || 20
      e.speed = a.speed || 8
    } else if (e.mode === 'time') e.sec = a.sec || 45
    else e.reps = a.reps || 10
    if (a.weight !== undefined && a.weight > 0) e.weight = a.weight
    if (isPolicy(a.prog)) e.prog = a.prog
    if (Number.isInteger(a.repsMin)) e.repsMin = a.repsMin
    if (Number.isInteger(a.repsMax)) e.repsMax = a.repsMax
    if (Number.isInteger(a.setsMax)) e.setsMax = a.setsMax // triple progression's set ceiling
    // Only when the Coach disagreed with the catalogue: an absent flag has always meant
    // "whatever the exercise says", and writing one out would freeze today's dataset into
    // the plan.
    if (a.bodyweight != null) e.bodyweight = !!a.bodyweight
    if (a.side) e.side = true
    const at = a.position !== undefined && Number.isInteger(a.position) ? Math.min(a.position, r.ex.length) : r.ex.length
    r.ex.splice(at, 0, e)
    cleanupSg(r.ex)
  },
  'remove-exercise': (s, c) => {
    const r = need(findRoutine(s, c.target?.routineId))
    r.ex = r.ex.filter((e) => e.id !== c.target?.exId)
    cleanupSg(r.ex)
  },
  'swap-exercise': (s, c) => {
    const r = need(findRoutine(s, c.target?.routineId))
    const i = r.ex.findIndex((e) => e.id === c.target?.exId)
    const old = r.ex[i]
    if (i < 0 || !old) throw new Error('missing exercise')
    const a = afterOf(c)
    // Keep the old prescription unless the Coach deliberately changed it: a swap is about the
    // movement, and silently resetting sets and reps would be a second change nobody approved.
    //
    // The two v1.2.4 flags are the exception, and they have to be: they describe the *movement*,
    // not the prescription. Carrying `side: true` from a lunge onto a leg press would make the
    // app halve a rep count that was never per-side, so an explicit flag is dropped and the new
    // exercise goes back to whatever the catalogue says about it.
    const { bodyweight: _bodyweight, side: _side, ...keep } = old
    r.ex[i] = {
      ...keep,
      id: canonicalExId(a.id) ?? '',
      ...(a.sets ? { sets: a.sets } : {}),
      ...(a.reps ? { reps: a.reps } : {}),
      ...(a.weight !== undefined && a.weight > 0 ? { weight: a.weight } : {}),
    }
  },
  sets: (s, c) => {
    need(findExIn(s, c)).sets = afterNum(c)
  },
  reps: (s, c) => {
    need(findExIn(s, c)).reps = afterNum(c)
  },
  repsMin: (s, c) => {
    need(findExIn(s, c)).repsMin = afterNum(c)
  },
  repsMax: (s, c) => {
    need(findExIn(s, c)).repsMax = afterNum(c)
  },
  sec: (s, c) => {
    need(findExIn(s, c)).sec = afterNum(c)
  },
  cardio: (s, c) => {
    const e = need(findExIn(s, c))
    const a = afterOf(c)
    if (a.min != null) e.min = a.min
    if (a.speed != null) e.speed = a.speed
  },
  inc: (s, c) => {
    need(findExIn(s, c)).inc = afterNum(c)
  },
  'exercise-prog': (s, c) => {
    need(findExIn(s, c)).prog = afterPolicy(c)
  },
  'routine-prog': (s, c) => {
    need(findRoutine(s, c.target?.routineId)).prog = afterPolicy(c)
  },
  reorder: (s, c) => {
    const r = need(findRoutine(s, c.target?.routineId))
    const by = new Map(r.ex.map((e) => [e.id, e]))
    if (!Array.isArray(c.after)) throw new Error('bad change')
    const next = c.after.map((id: unknown) => by.get(String(id))).filter((e): e is RoutineSlot => !!e)
    // Distinct exercises, not just the right count: an order naming one id twice maps to the
    // same object twice and still counts right, which drops an exercise and leaves the
    // survivor aliased into two slots that then edit each other.
    if (next.length !== r.ex.length || new Set(next).size !== r.ex.length) throw new Error('incomplete reorder')
    r.ex = next
    cleanupSg(r.ex)
  },
  superset: (s, c) => {
    const r = need(findRoutine(s, c.target?.routineId))
    const i = r.ex.findIndex((e) => e.id === c.target?.exId)
    const anchor = r.ex[i]
    if (i < 0 || !anchor) throw new Error('missing exercise')
    const a = afterOf(c)
    if (!a.link) {
      delete anchor.sg
      cleanupSg(r.ex)
      return
    }
    // Splicing the partner out from under the anchor when they are the same exercise leaves
    // nothing to tag; refuse rather than reorder the routine on the way to a TypeError.
    if (a.with === c.target?.exId) throw new Error('superset with itself')
    const j = r.ex.findIndex((e) => e.id === a.with)
    if (j < 0) throw new Error('missing partner')
    // Supersets are a property of adjacency in this app; move the partner next to it first.
    const [partner] = r.ex.splice(j, 1)
    if (!partner) throw new Error('missing partner')
    const at = r.ex.findIndex((e) => e.id === c.target?.exId)
    r.ex.splice(at + 1, 0, partner)
    const tag = uid().slice(0, 6)
    anchor.sg = tag
    partner.sg = tag
  },
  'add-routine': (s, c) => {
    const a = afterOf(c)
    if (!Array.isArray(a.ex)) throw new Error('bad change')
    ;(s.routines ??= []).push({
      id: uid(),
      name: a.name ?? '',
      emoji: a.emoji || '🏋️',
      ...(isPolicy(a.prog) ? { prog: a.prog } : {}),
      ex: a.ex.map((e): RoutineSlot => ({
        id: canonicalExId(e.id) ?? '',
        sets: e.sets || 3,
        mode: e.mode || 'reps',
        // The same targets and defaults as 'add-exercise': a cardio entry used to get reps (#640).
        ...(e.mode === 'cardio'
          ? { min: e.min || 20, speed: e.speed || 8 }
          : e.mode === 'time'
            ? { sec: e.sec || 45 }
            : { reps: e.reps || 10 }),
        ...(Number.isInteger(e.repsMax) ? { repsMax: e.repsMax } : {}),
        ...(Number.isInteger(e.setsMax) ? { setsMax: e.setsMax } : {}),
        ...(e.bodyweight != null ? { bodyweight: !!e.bodyweight } : {}),
        ...(e.side ? { side: true } : {}),
      })),
    })
  },
  'remove-routine': (s, c) => {
    // The same delete as Plan and RoutineEdit. It used to compare each weekday with ===, which
    // missed a combined day (a list) and left the deleted id on it. The week comes back from the
    // snapshot on a revert; the dropped reschedules are not in the snapshot, so they are recorded.
    const id = c.target?.routineId
    if (!id) throw new Error('bad change')
    recordDayPlanDrops(s, deleteRoutine(s, id))
  },
  'rename-routine': (s, c) => {
    if (typeof c.after !== 'string') throw new Error('bad change')
    need(findRoutine(s, c.target?.routineId)).name = c.after
  },
  // How an exercise warms up (lib/warmup-ramp.js): Auto, a block of its own, or none. The older
  // ramp-set count goes, since the choice now says it.
  warmup: (s, c) => {
    const e = need(findExIn(s, c))
    const a = afterOf(c)
    const mode = a.mode
    if (mode !== 'auto' && mode !== 'own' && mode !== 'none') throw new Error('bad warm-up')
    const rows = mode === 'own' ? (a.rows || []).map((row) => cleanOwnRow(row)).filter((row) => !!row).slice(0, 5) : []
    if (mode === 'own' && !rows.length) throw new Error('bad warm-up')
    delete e.warmupSets
    e.warmup = mode
    if (rows.length) e.warmupRows = rows
    else delete e.warmupRows
  },
  // A programme (lib/programmes.js): a new one over the schedule you train by now, or the weeks
  // of one you have replaced. Never started here: running it stays your call, on Plan.
  programme: (s, c) => {
    const a = afterOf(c)
    const weeks = Array.isArray(a.weeks) ? a.weeks : []
    if (!weeks.length) throw new Error('bad programme')
    const id = c.target?.programmeId
    const was = id ? programmeById(s, id) : null
    if (id && !was) throw new Error('missing programme')
    const base = was || newProgramme(s, String(a.name || 'Coach programme').slice(0, 60), weeks.length)
    const next = normalizeProgramme({
      ...base,
      ...(a.name ? { name: String(a.name).slice(0, 60) } : {}),
      weeks,
    })
    if (!next) throw new Error('bad programme')
    const snaps = coachOf(s).snapshots
    const snap = snaps[snaps.length - 1]
    if (snap && !snap.programmeRestore)
      snap.programmeRestore = { id: next.id, prev: was ? clone(s.programmes?.[next.id] ?? null) : null }
    saveProgramme(s, next)
  },
  week: (s, c) => {
    // A single-routine op: the slot is a list, but the Coach only ever names one routine (or
    // rest), and it replaces the day. This collapses a combined day to one routine — the same
    // stated limitation as a DayOverride (see docs/dev/COMBINE_ROUTINES.md §8).
    const d = c.target?.weekday
    if (d == null) throw new Error('missing target')
    const week = (s.week ??= {})
    if (c.after == null || c.after === 'rest') delete week[d]
    else week[d] = [String(c.after)]
  },
}
export const CHANGE_TYPES = Object.keys(CHANGE_APPLY)

function findExIn(s: AppState, c: ReviewChange): RoutineSlot | null {
  return findEx(findRoutine(s, c.target?.routineId), c.target?.exId)
}
function need<T>(x: T | null | undefined): T {
  if (!x) throw new Error('missing target')
  return x
}

/**
 * Apply the accepted subset, atomically (FR-30).
 *
 * Atomic comes free from how the store works: `update()` hands us a throwaway clone and only
 * keeps it if we return normally. Throwing part-way through therefore discards every change
 * this function already made, which is precisely the transaction we want — no half-applied
 * change-set, ever.
 */
export function applyChangeSet(
  s: AppState,
  proposal: CoachProposalLike,
  acceptedIds: Iterable<string> | null | undefined,
): { applied: number; rejected?: number; logId?: string } {
  validateProposal(proposal)
  const accepted = new Set<string>(acceptedIds || [])
  const changes = (proposal.changes || []).filter((c) => accepted.has(c.id) && c.status !== 'stale')
  if (!changes.length) return { applied: 0 }

  pushSnapshot(s, proposal.id, 'Before the Coach’s changes')
  const applied: ChangeDecision[] = []
  for (const c of changes) {
    const apply = CHANGE_APPLY[c.type]
    if (!apply) throw new Error('That proposal can’t be read.')
    apply(s, c)
    applied.push(decisionOf(c, 'accepted'))
  }
  // Turned-down changes keep their before/after too: the chat shows the whole proposal back
  // later, and "you declined something about sets" is not a memory anyone can use.
  const rejected = (proposal.changes || [])
    .filter((c) => !accepted.has(c.id))
    .map((c) => decisionOf(c, c.status === 'stale' ? 'stale' : 'rejected'))

  const logId = appendLog(s, {
    kind: 'review',
    at: Date.now(),
    proposalId: proposal.id,
    summary: proposal.summary || '',
    evidence: proposal.evidence || null,
    notes: proposal.notes || [],
    decisions: [...applied, ...rejected],
  })
  coachOf(s).lastReview = { at: Date.now() }
  return { applied: applied.length, rejected: rejected.length, logId }
}

/** Turned down whole, or expired: recorded so a later review knows not to re-propose it. */
export function recordDismissal(s: AppState, proposal: CoachProposalLike): string {
  const logId = appendLog(s, {
    kind: proposal.kind === 'create' ? 'create' : 'review',
    at: Date.now(),
    proposalId: proposal.id,
    summary: proposal.summary || '',
    dismissed: true,
    evidence: proposal.evidence || null,
    notes: proposal.notes || [],
    ...(proposal.bundle ? { bundle: lightBundle(proposal.bundle), iteration: proposal.iteration || 1 } : {}),
    decisions: (proposal.changes || []).map((c) => decisionOf(c, 'rejected')),
  })
  if (proposal.kind !== 'create') coachOf(s).lastReview = { at: Date.now() }
  return logId
}

/** A debrief has no decision to make: it is read, kept, and shown again on request. */
export function recordDebrief(s: AppState, proposal: CoachProposalLike): string {
  return appendLog(s, {
    kind: 'debrief',
    at: Date.now(),
    proposalId: proposal.id,
    workout: proposal.workout || null,
    summary: proposal.summary || '',
    score: proposal.score ?? null,
    highlights: proposal.highlights || [],
    watch: proposal.watch || [],
    nextTime: proposal.nextTime || [],
  })
}

/* ============================ display helpers ============================ */

export const exName = (id: string | null | undefined): string => (id != null && EXIDX[id]?.n) || 'Unknown exercise'
// Catalogue names are lower-case; a title reads better with each word capitalised, and doing it
// here rather than with CSS keeps a German sentence around the name from being Title Cased too.
const cap = (s: string): string => String(s || '').replace(/(^|\s)(\p{L})/gu, (_m, sp: string, ch: string) => sp + ch.toUpperCase())
export const exTitle = (id: string | null | undefined): string => cap(exName(id))

/** Human label for a change, used on the review screen and in the log. */
export function changeTitle(c: ReviewChange, _S?: AppState | null): string {
  const ex = c.target?.exId ? exTitle(c.target.exId) : null
  const a = afterOf(c)
  switch (c.type) {
    case 'add-exercise':
      return `Add ${exTitle(a.id)}`
    case 'remove-exercise':
      return `Remove ${ex}`
    case 'swap-exercise':
      return `Swap ${ex} for ${exTitle(a.id)}`
    case 'sets':
      return `${ex}: sets`
    case 'reps':
      return `${ex}: reps`
    case 'repsMin':
      return `${ex}: rep-range floor`
    case 'repsMax':
      return `${ex}: rep-range ceiling`
    case 'sec':
      return `${ex}: hold time`
    case 'cardio':
      return `${ex}: duration & pace`
    case 'inc':
      return `${ex}: load step`
    case 'exercise-prog':
      return `${ex}: progression`
    case 'routine-prog':
      return 'Routine progression'
    case 'reorder':
      return 'Reorder exercises'
    case 'superset':
      return a.link ? `Superset ${ex} with ${exTitle(a.with)}` : `Unlink superset on ${ex}`
    case 'add-routine':
      return `Add routine “${a.name}”`
    case 'remove-routine':
      return 'Remove a routine'
    case 'rename-routine':
      return `Rename routine to “${String(c.after)}”`
    case 'week':
      return c.target?.weekday != null && Number.isInteger(c.target.weekday)
        ? `${DAYN[c.target.weekday]}: what’s planned`
        : 'Change what’s planned on one day'
    case 'warmup':
      return `${ex}: warm-ups`
    case 'programme':
      return c.target?.programmeId
        ? `Revise programme “${a.name || ''}”`
        : `New programme “${a.name || ''}”`
    default:
      return c.type
  }
}

/** Short before/after strings for the diff column. */
export function changeValues(c: ReviewChange, S?: AppState | null): { before: string; after: string } | null {
  const routineName = (id: unknown): string => (S?.routines || []).find((r) => r.id === id)?.name || String(id)
  const a = afterOf(c)
  const fmt = (v: unknown): string => {
    // `week` first — its value is a routine-id list (an array is also an object, so it has to
    // win before the generic branches). Render as " + "-joined routine names; null / empty /
    // "rest" all read as Rest.
    if (c.type === 'week') {
      const ids = listOf(v).filter((x) => x && x !== 'rest')
      return ids.length ? ids.map(routineName).join(' + ') : 'Rest'
    }
    if (v == null) return '–'
    if (isObj(v)) return v.id ? exTitle(String(v.id)) : (typeof v.name === 'string' && v.name) || JSON.stringify(v)
    if (typeof v === 'object') return JSON.stringify(v)
    if (Array.isArray(v)) return v.length + ''
    return String(v)
  }
  if (c.type === 'warmup') return { before: warmupWord(c.before), after: warmupWord(a.mode, a.rows) }
  if (c.type === 'programme') {
    const weeks = a.weeks || []
    const was = isObj(c.before) ? Number(c.before.weeks) || 0 : 0
    return {
      before: c.before ? (was === 1 ? `${was} week` : `${was} weeks`) : '–',
      after:
        (weeks.length === 1 ? `${weeks.length} week` : `${weeks.length} weeks`) +
        (weeks.some((w) => w.deload) ? ' · ' + 'deload included' : ''),
    }
  }
  if (['add-exercise', 'add-routine', 'reorder'].includes(c.type)) return null
  if (['remove-exercise', 'remove-routine'].includes(c.type)) return null
  return { before: fmt(c.before), after: fmt(c.after) }
}

/** A warm-up choice as a short word, the rows of a block of your own spelled out. */
function warmupWord(mode: unknown, rows?: OwnWarmupRow[]): string {
  if (mode === 'auto') return 'Auto'
  if (mode === 'none') return 'None'
  if (mode === 'own') return rows?.length ? ownRowsLine(rows, 'Bar') : 'My own'
  return 'Default'
}

/**
 * What a change to how an exercise progresses means at the gym, in the app's own words: the same
 * line the exercise settings show under each rule. Next to the Coach's `why`, so "double
 * progression" is never the whole explanation. Null for changes that need none.
 */
export function changeMeaning(c: ReviewChange): string | null {
  if ((c.type === 'exercise-prog' || c.type === 'routine-prog') && isPolicy(c.after) && POLICY_DESC[c.after])
    return POLICY_NAME[c.after] + ': ' + POLICY_DESC[c.after]
  const a = afterOf(c)
  if (c.type === 'warmup') {
    return a.mode === 'auto'
      ? 'The app ramps up from your work weight: more warm-up sets when it is heavy, fewer when it is light, on your gym’s plates.'
      : a.mode === 'own'
        ? 'These warm-ups come before the work sets every session, as a share of the work weight, so they grow with it.'
        : a.mode === 'none'
          ? 'Straight into the work sets.'
          : null
  }
  if (c.type === 'programme') {
    const weeks = a.weeks || []
    return (
      'Saved under Plan → Programmes. It starts when you start it.' +
      ' ' +
      weeks
        .map((w, i) => {
          const bits = Object.values(w.t || {}).map((x) => (x.pct != null ? x.pct + '%' : 'RPE ' + x.rpe))
          return (
            `Week ${i + 1}` +
            ': ' +
            (w.deload ? 'deload' : bits.length ? [...new Set(bits)].join(', ') : w.rpe != null ? 'RPE ' + w.rpe : '–')
          )
        })
        .join(' · ')
    )
  }
  return null
}
