/* Two copies of the account state, one merged copy.
 *
 * The server refuses a push over a document the device never saw (PUT /api/data with a stale
 * `baseRev` answers 409 and hands back the current document). Before revisions the newer `_ts`
 * simply replaced the other copy wholesale — which is exactly how a desktop tab that sat open
 * all day dropped the workout the phone logged in the meantime. The merge keeps both sides'
 * entries and lets the newer copy decide everything that has no natural union.
 *
 * Rules, by field:
 *   - scalars and settings, `week`, `dayPlan`, `wc`, `reminder`, `queue`, `rotation`, …: each from
 *     the copy that changed it last by its own stamp in `edited` (stampEdits; `week`, `dayPlan`,
 *     exNotes and barWeights per day or per exercise, `programmes` per programme, `modules` per module), from the copy with the newer `_ts` when
 *     neither side stamped it or on a tie
 *   - equipProfiles, gymCards: union by id; of an id that both have, field by field as below
 *   - workouts, routines, customEx, equipProfiles, gymCards: of an id that both have, each field
 *     from the side that changed it last by its own stamp (`_f`, stampEntry / mergeEntry), the
 *     version edited last for every field neither side stamped
 *   - customEx: union by id; of an id that both have, the version edited last by its own `_ts`
 *     (stampCustomEx), the newer copy's on a tie — a photo or link added on one device must not
 *     be lost to the other's copy just because that one logged a set since
 *   - workouts: union by id; of an id that both have, the version edited last by its own `_ts`
 *     (stampWorkout — a workout changed after it was logged: its sets edited, moved to another
 *     day, its length or note corrected), the newer copy's on a tie; sorted by day and start
 *     like every other writer. Its `media` list is the exception: the union by hash of both
 *     copies' lists (the kept version's in its order, then the other's extras), so a photo added
 *     on one device survives the other's edit of the same workout — or its own photo
 *     (mergeWorkoutMedia)
 *   - routines: union by id in the newer copy's order, a routine only the older copy has next to
 *     its neighbour there (unionByNeighbours); of an id that both have, the version
 *     edited last by its own `_ts` (stampRoutines), the newer copy's on a tie
 *   - bodyweight, measurements: union by day, the later-edited (`t`) entry of a day that both have
 *   - favEx: ordered set union, the newer copy first
 *   - exWeights: union by exercise, the better `w` for that exercise — larger for an ordinary
 *     lift, smaller on an assistance machine (a PR logged on the other device must not be
 *     forgotten, whichever way it runs). An exercise in a workout whose edited version was kept
 *     is the exception: the edit may have taken away the set the kept weight came from, so it
 *     is the best of the merged history and of the editing copy's own, and the other copy's
 *     can no longer bring a corrected typo back. exNotes, barWeights: key union
 *   - balanceOverrides, loadKind, plates, dbLoad, dumbbells, stackWeights, exUnit, dayNotes, dayPhotos: key union; of a key both
 *     have, the entry set last by its own `_ts`, a clear included (mergeStampedMap), the newer
 *     copy's on a tie. For plates and dumbbells the key is the unit, so the inventory of one unit
 *     is kept whole, as last edited; for dayNotes the key is the date, so each day's note is its own
 *   - challenges: per month, the picks made first and the union of the ones done (mergeChallenges)
 *   - `_ts`: the later of the two; `_rev` dropped (the server sets it); `active` left to the caller
 *
 * Two rules come before all of these:
 *
 *   - Units. Every weight in a copy is in its `unit`, so two copies in different units are never
 *     merged number by number: one is brought into the other's unit first (sameUnit). The unit
 *     that stays is the one chosen last — `unitSet.at`, stamped by a unit switch — or, with no
 *     stamp to tell, the newer copy's; with `prefer`, the preferred side's. A switch that only
 *     changed the label (`unitSet.convert === false`: the numbers were in the new unit all along)
 *     relabels the other copy instead of converting it. A copy converted to lb on one device used
 *     to meet the other device's kg copy and come back as kg with lb numbers under it.
 *   - Reset. "Reset everything" stamps the empty copy with `resetAt` and with `resetIds`: the keys
 *     of every entry it wiped — workouts, routines, custom exercises, weigh-ins (day and entry
 *     time), gym cards, equipment profiles, favourites, notes, bar weights and the stamped
 *     settings maps — of this device's copy and of the server's (resetIdsOf). A copy that has not
 *     seen that reset (an older or no `resetAt`) loses exactly those entries and keeps everything
 *     else, whatever its dates say: old sessions added on that device, a device whose
 *     clock runs behind, an entry with no date at all (sinceReset). Only a reset stamped before
 *     `resetIds` existed falls back to judging by time. The reset copy's settings and plan win
 *     whatever the `_ts`. `resetAt` only ever moves forward: the merge keeps the later one (with
 *     its ids; the union of both for the same reset; with `prefer`, the preferred side's), and so do a replace in
 *     the store and the server's PUT — a restored backup that carried no stamp would otherwise be
 *     taken for a copy older than the reset and wiped again. Before, a device with an unsent
 *     change got the 409, merged, and its union brought the whole wiped profile back. Not with
 *     `prefer`: a sign-in adds what a device logged signed out, which is not a copy of this
 *     account's history.
 *
 * After all of these, removals: an entry either copy records in `deleted` (stampDeletions) as
 * removed after it was last edited is left out, whatever the other copy still holds. With
 * `prefer` the reset stamp and the removals are the preferred side's only. Without it a
 * device that came back online after any time away brought back every workout, routine, custom
 * exercise, weigh-in or favourite the other device had removed meanwhile.
 */
import { beatsWeight } from './exercises.ts'
import { bestWeightForEntry } from './history.ts'
import { convertStateUnit, convertBodyWeight } from './units.ts'
import { sanitizeAccent } from './accent.ts'
import { readDayNote as readNote } from './day-notes.ts'
import { mergeChallenges } from './challenges.ts'
import { mergeDay, dailyModeOf, settleAll, isStoredDay } from './weigh-ins.ts'
import type { StoredDay } from './weigh-ins.ts'
import { applyExerciseMerges } from './exercise-merge.ts'
import type { AppState, ResetIds, UndoMark } from './domain-types.ts'

// The copies merged here come from other devices, older apps and API clients: every field is read
// as JSON of unknown shape (as api/sync-stamps.ts does), and the profile's own types only at the
// edges (AppState in, AppState out).
type JsonMap = Record<string, unknown>
const isMap = (v: unknown): v is JsonMap => !!v && typeof v === 'object' && !Array.isArray(v)
// Any object, arrays included: what `x && typeof x === 'object'` lets through.
const isObject = (v: unknown): v is JsonMap => !!v && typeof v === 'object'
// `v?.[k]` for a value of unknown shape.
const field = (v: unknown, k: string): unknown => (isObject(v) ? v[k] : undefined)
const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o))
function list<T>(v: T[] | null | undefined): T[]
function list(v: unknown): unknown[]
function list(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}
// A key of an entry, a day or an exercise; null-ish for an entry that has none.
type KeyFn = (x: unknown) => unknown
const idOf: KeyFn = (x) => field(x, 'id')
// The maps whose every entry carries its own edit time (mergeStampedMap). dayNotes is a day's
// note on a day off (lib/day-notes.js), one entry per date.
// dayPhotos is a progress photo filed under a day (lib/day-photos.js), one entry per photo.
// recoverySessions is a sauna or an ice bath (lib/recovery-sessions.js), one entry per session;
// gymNotes a note pinned at one gym, journalFolders a saved journal filter (lib/journal.js),
// activities a run or a football match (lib/activities.js), one entry per session.
export const STAMPED_MAPS: string[] = [
  'balanceOverrides',
  'loadKind',
  'plates',
  'dbLoad',
  'dumbbells',
  'stackWeights',
  'exUnit',
  'dayNotes',
  'dayPhotos',
  'exMerged',
  'exGym',
  'sessionTargets',
  'exMedia',
  'recoverySessions',
  'gymNotes',
  'journalFolders',
  'dayForm',
  'activities',
]

/** The copy with the later `_ts`; on a tie the first argument (callers pass local first). */
export const newerOf = <T,>(a: T, b: T): T => ((Number(field(b, '_ts')) || 0) > (Number(field(a, '_ts')) || 0) ? b : a)

/**
 * Entries of `newer` in their order, then those of `older` whose key nothing in `newer` has.
 * Same key → `newer`'s entry. Duplicate keys within one list are dropped (first wins).
 */
export function unionById(newer: unknown = [], older: unknown = [], key: KeyFn = idOf): unknown[] {
  const seen = new Set()
  const out: unknown[] = []
  for (const x of [...list(newer), ...list(older)]) {
    const k = key(x)
    if (k == null) {
      out.push(x)
      continue
    }
    if (seen.has(k)) continue
    seen.add(k)
    out.push(x)
  }
  return out
}

/**
 * unionById for a list whose order the user set (routines): `newer`'s entries in their order, and
 * each entry only `older` has goes in right after its nearest earlier neighbour in `older` (at
 * the start when it has none there). Appending them sent a routine that one device put back
 * (Plan's Undo) to the end of the list whenever the other device's copy was the newer one.
 */
export function unionByNeighbours(newer: unknown = [], older: unknown = [], key: KeyFn = idOf): unknown[] {
  const out = unionById(newer, [], key)
  const at = new Set(out.map(key).filter((k) => k != null))
  const keyless: unknown[] = []
  let prev: unknown = null
  for (const x of list(older)) {
    const k = key(x)
    if (k == null) {
      keyless.push(x)
      continue
    }
    if (!at.has(k)) {
      const i = prev == null ? -1 : out.findIndex((y) => key(y) === prev)
      out.splice(i + 1, 0, x)
      at.add(k)
    }
    prev = k
  }
  return out.concat(keyless)
}

const workoutKey: KeyFn = (w) => (field(w, 'id') != null ? field(w, 'id') : `${field(w, 'd')}|${field(w, 'start')}`)

/**
 * The photos and videos of a workout both copies have: `kept`'s list as it stands (its order,
 * its refs), then every ref of `other`'s list whose hash `kept` lacks. Whole-record merging lost a
 * photo added on one device whenever the other edited that workout's note, date or length, or
 * added a photo of its own, later — the other copy's version was kept, and with it its list.
 *
 * The price is the file's known limit, one field in: with no record of what was removed, a photo
 * taken off on one device inside the conflict window comes back from the other copy that still
 * lists it — a resurrected photo is one tap to remove again, a lost one is gone. A removal the
 * other device has already pulled sticks, since neither copy lists it any more. Refs are carried
 * as they are; readers normalise and cap (workoutMediaOf). Mutates and returns `kept`.
 */
export function mergeWorkoutMedia<T>(kept: T, other: unknown): T {
  if (!isObject(kept)) return kept
  const k: JsonMap = kept
  const mine = list(k.media)
  const theirs = list(field(other, 'media'))
  if (!theirs.length) return kept
  const hashOf = (m: unknown) => {
    const h = field(m, 'hash')
    return typeof h === 'string' ? h : null
  }
  const seen = new Set(mine.map(hashOf).filter(Boolean))
  const extra: unknown[] = []
  for (const m of theirs) {
    const h = hashOf(m)
    if (!h || seen.has(h)) continue
    seen.add(h)
    extra.push(clone(m))
  }
  if (extra.length) k.media = [...(Array.isArray(k.media) ? k.media : []), ...extra]
  return kept
}
// Day strings ('YYYY-MM-DD') compare as text; a missing one as JS compares undefined.
const dayLess = (x: unknown, y: unknown) => String(x) < String(y) && x != null && y != null
const byDayStart = (a: unknown, b: unknown) =>
  field(a, 'd') === field(b, 'd')
    ? (Number(field(a, 'start')) || 0) - (Number(field(b, 'start')) || 0)
    : dayLess(field(a, 'd'), field(b, 'd'))
      ? -1
      : 1

/**
 * One entry per day; where both have a day, the one edited later (`t`); sorted by day. A day with
 * several weigh-ins (`ins`, lib/weigh-ins.js) joins both copies' readings instead, each reading
 * as edited last, and leaves out the ones either copy removed; `mode` (S.bwDaily) picks the day's
 * value from them.
 */
export function mergeBodyweight(a: unknown = [], b: unknown = [], mode = 'first'): StoredDay[] {
  const byDay = new Map<unknown, StoredDay>()
  for (const e of [...list(a), ...list(b)]) {
    if (!isStoredDay(e) || e.d == null) continue
    const cur = byDay.get(e.d)
    // Two copies of one day: their readings merged (lib/weigh-ins.ts mergeDay).
    if (!cur) byDay.set(e.d, e)
    else {
      const m = mergeDay(cur, e, mode)
      if (m) byDay.set(e.d, m)
      else byDay.delete(e.d)
    }
  }
  return [...byDay.values()].sort((x, y) => (dayLess(x.d, y.d) ? -1 : 1))
}

// The kept load per exercise. "The larger one wins" held while the app only ever raised it —
// but an assistance machine progresses downwards, so there the smaller number is the newer,
// harder setting and taking the larger would hand back the help the other device just dropped
// (issue #232). `beatsWeight` knows which way round each exercise runs; the date breaks a tie
// on an exercise where both sides moved in the same direction.
function mergeExWeights(n: unknown = {}, o: unknown = {}): JsonMap {
  const nm = isObject(n) ? n : {},
    om = isObject(o) ? o : {}
  const out: JsonMap = { ...om, ...nm }
  for (const k of Object.keys(om)) {
    if (!(nm[k] && om[k])) continue
    if (beatsWeight(k, Number(field(om[k], 'w')) || 0, Number(field(nm[k], 'w')) || 0)) out[k] = om[k]
  }
  return out
}

// The kept load of an exercise that a kept workout edit touched (see mergeStates): the best set in
// the merged history, or the editing copy's own kept load when that is better still — the other
// copy's may be the very typo the edit corrected. `sources` are the exWeights of each copy whose
// edit was kept. Nothing left to read removes the key, as the edit itself did.
function correctedExWeight(id: string, workouts: unknown[], sources: Iterable<unknown>): JsonMap | null {
  let best: JsonMap | null = null
  let bestW = 0
  const consider = (c: unknown) => {
    const w = Number(field(c, 'w'))
    if (isObject(c) && w > 0 && (!best || beatsWeight(id, w, bestW))) {
      best = c
      bestW = w
    }
  }
  for (const w of workouts) {
    for (const e of list(field(w, 'entries')))
      if (isObject(e) && e.id === id) consider({ w: bestWeightForEntry(e), d: field(w, 'd') })
  }
  for (const src of sources) consider(field(src, id))
  return best
}

/**
 * Stamps `_ts` on a saved workout changed after it was logged — its sets edited, moved to another
 * day or time, its length or its note corrected — the edit time mergeStates needs to keep the
 * version edited last, the way stampRoutines does for a plan. Without it the copy that was newer
 * as a whole decided: a phone that logged a weigh-in after the desktop corrected a workout brought
 * the uncorrected one back on the next conflict. Mutates and returns `w`.
 */
export function stampWorkout<T>(w: T, now = Date.now()): T {
  if (isObject(w)) {
    const x: JsonMap = w
    x._ts = now
  }
  return w
}

const stampOf = (v: unknown) => (isObject(v) ? Number(v._ts) || 0 : 0)


// ---- The Coach's history (`coach.chat`, `coach.log`, `coach.snapshots`) -----------------------
//
// `coach` is one setting to the stamps (`edited.coach`), so the copy that changed it last used to
// win it whole: a device that had sat on the Coach screen wrote one line into its older copy, and
// the other device's messages, log entries and Undo snapshots were gone (#779). These three lists
// only ever grow at the end, so they are joined instead: every entry of either copy once (by `id`,
// a snapshot by when it was taken and for which proposal), in the order they were written (`at`),
// and the newest few kept as lib/coach.js keeps them. The rest of `coach` (consent, profile,
// cadence) still comes from the copy that changed it last.
//
// An Undo takes a snapshot off the ring. Its log entry names the snapshot it used (`snap`, or for
// an older app the proposal it put back), and a snapshot so named never comes back from the copy
// that still holds it: that would offer the same Undo twice.
// The bounds of lib/coach.js (SNAPSHOT_MAX, LOG_MAX, CHAT_MAX, NAMESPACE_MAX), copied rather than
// imported: coach.ts pulls in the plan code, the merge must not. sync-merge.test.ts checks them.
export const COACH_CAPS = { chat: 40, log: 50, snapshots: 3 }
const COACH_NAMESPACE_MAX = 256 * 1024
export const snapshotKey = (x: unknown): string | null =>
  isMap(x) ? (x.id != null ? String(x.id) : `${Number(x.at) || 0}|${String(x.proposalId ?? '')}`) : null
const coachKey: Record<'chat' | 'log' | 'snapshots', (x: unknown) => string | null> = {
  chat: (x) => (isMap(x) && x.id != null ? String(x.id) : null),
  log: (x) => (isMap(x) && x.id != null ? String(x.id) : null),
  snapshots: snapshotKey,
}

// `xs` then `ys`, each key once (first wins), in the order written: by `at`, and an entry without
// one where it stood after its predecessor. Keyless entries stay, from `xs` only.
function unionInTime(xs: unknown, ys: unknown, key: (x: unknown) => string | null): unknown[] {
  const seen = new Set(),
    out: { x: unknown; at: number; from: number; i: number }[] = []
  let i = 0
  const sides: [number, unknown[]][] = [
    [0, list(xs)],
    [1, list(ys)],
  ]
  for (const [from, l] of sides) {
    let at = 0
    for (const x of l) {
      if (x == null) continue
      const k = key(x)
      if (Number(field(x, 'at')) > 0) at = Number(field(x, 'at'))
      if (k == null) {
        if (!from) out.push({ x, at, from, i: i++ })
        continue
      }
      if (seen.has(k)) continue
      seen.add(k)
      out.push({ x, at, from, i: i++ })
    }
  }
  out.sort((a, b) => a.at - b.at || a.from - b.from || a.i - b.i)
  return out.map((e) => e.x)
}

/**
 * The Coach namespace of two copies: `win`'s (the copy that changed it last), with its chat, log
 * and Undo snapshots joined with `other`'s (see above). Returns a new object, or `win` as it is
 * when either side has no namespace to join.
 */
export function mergeCoach<T>(win: T, other: unknown): T {
  if (!isMap(win) || !isMap(other)) return win === undefined ? win : clone(win)
  const out: JsonMap = clone(win)
  for (const f of ['chat', 'log', 'snapshots'] as const) {
    if (!Array.isArray(win[f]) && !Array.isArray(other[f])) continue
    out[f] = clone(unionInTime(win[f], other[f], coachKey[f]))
  }
  // Snapshots an Undo on either side already used.
  const used = new Set<string | null>(),
    byProposal: JsonMap[] = []
  for (const e of list(out.log)) {
    if (!isMap(e) || e.kind !== 'revert') continue
    if (e.snap != null) used.add(String(e.snap))
    else if (e.proposalId != null) byProposal.push(e)
  }
  if (out.snapshots) {
    out.snapshots = list(out.snapshots).filter(
      (x) =>
        !used.has(snapshotKey(x)) &&
        !byProposal.some(
          (e) => field(x, 'proposalId') === e.proposalId && (Number(field(x, 'at')) || 0) <= (Number(e.at) || 0),
        ),
    )
  }
  for (const [f, max] of Object.entries(COACH_CAPS)) {
    const xs = out[f]
    if (Array.isArray(xs) && xs.length > max) out[f] = xs.slice(-max)
  }
  // The namespace's own size guard (lib/coach.js trim), the same oldest-first order.
  let guard = 0
  while (JSON.stringify(out).length > COACH_NAMESPACE_MAX && guard++ < 60) {
    if (list(out.chat).length > 8) list(out.chat).shift()
    else if (list(out.snapshots).length > 1) list(out.snapshots).shift()
    else if (list(out.log).length > 1) list(out.log).shift()
    else break
  }
  // `out` is `win`'s copy with the joined lists in it.
  return out as T
}

// ---- Entries merged field by field ----------------------------------------------------------
//
// A workout, routine, custom exercise, equipment profile or gym card edited on two devices kept
// the version edited last as a whole: a set corrected from 100 to 110 on one device was reverted
// by a note added on the other, a routine's 3 sets turned 5 lost to a rename, a custom exercise's
// photo to a rename. Each edit now records, per field, when it changed it (`_f`, stampEntry), and
// the merge takes every field from the side that changed it last (mergeEntry). A field neither
// side stamped follows the version edited last, as before.
const ENTRY_META = new Set(['id', '_ts', '_f', '_u'])
const fieldTime = (x: unknown, k: string) => Number(field(field(x, '_f'), k)) || 0
const sameJSON = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y)

// ---- Undo ---------------------------------------------------------------------------------------
//
// An Undo that puts a field back exactly as it was before one change (a swipe's removal) is itself
// a change, stamped after the removal so it beats it on every device that already took the
// removal. But it also beat a change another device made to the same field before the removal
// and never saw: a set count edited offline in the routine whose exercise was swiped away and put
// back, a loop reordered offline while one routine was taken out of it and put back. The Undo
// meant "as if nothing happened", and that edit was lost.
//
// So such an Undo marks the field with what it undid: `[base, del, at]`, the field's stamp before
// the removal, the removal's stamp and the Undo's own (in an entry's `_u`, per field; in the
// copy's `undone`, per setting or plan day, as `edited` is). A merge then lets the other side's
// value win when its stamp falls strictly between `base` and `del`: a change made after the value
// the Undo put back, and before the removal it took back, which this device never saw. The value
// that wins is stamped just after the Undo, so every copy settles on it. A removal or edit seen
// after the removal (a stamp from `del` on) still loses to the Undo, as before.

// The marker of field `k` (`marks` is `_u` or `undone`) when it still describes the value stamped `at`.
const undoOf = (marks: unknown, k: string, at: number): unknown[] | null => {
  const u = isMap(marks) ? marks[k] : null
  return Array.isArray(u) && u.length === 3 && at > 0 && Number(u[2]) === at ? u : null
}
type Side = 'x' | 'y' | ''
// Between two stamps of one field, `x` (marked `ux`) and `y` (marked `uy`): which side's value
// stays ('x', 'y' or '' on a tie) and the stamp it carries. See above.
// An Undo and a change made on the removal can carry the same stamp when both clocks were lifted
// from the removal's (stampChange: one past the highest stamp). The Undo wins that tie, whichever
// copy is first: a first-wins tie kept a different value on each device, for good.
function undoPick(tx: number, ux: unknown[] | null, ty: number, uy: unknown[] | null): [Side, number] {
  if (tx > ty) return ux && ty > Number(ux[0]) && ty < Number(ux[1]) ? ['y', tx + 1] : ['x', tx]
  if (ty > tx) return uy && tx > Number(uy[0]) && tx < Number(uy[1]) ? ['x', ty + 1] : ['y', ty]
  return ux && !uy ? ['x', tx] : uy && !ux ? ['y', ty] : ['', tx]
}
// `marks` brought up to date with `stamps` after a change stamped `now`: a pending marker
// (`[base, del]`, set by the Undo itself) of a field this change stamped gets `now`; one whose field
// has moved on since is dropped. Returns the markers left, or null.
function settleMarks(marks: unknown, stamps: unknown, now: number): Record<string, unknown[]> | null {
  if (!isMap(marks)) return null
  const out: Record<string, unknown[]> = {}
  for (const [k, m] of Object.entries(marks)) {
    if (!Array.isArray(m)) continue
    const at = Number(field(stamps, k)) || 0
    if (m.length === 2 && at === now) out[k] = [Number(m[0]) || 0, Number(m[1]) || 0, now]
    else if (m.length === 3 && at > 0 && Number(m[2]) === at) out[k] = m
  }
  return Object.keys(out).length ? out : null
}

/**
 * What an Undo needs to mark what it put back (see above), taken right after the change it may
 * undo: for every stamped setting or plan day that change moved, its stamp before and after, and
 * its value before. `before` and `after` are the copies around the change.
 */
/** Per setting or plan day a change moved: its stamp before, after, and its value before (as JSON). */
export type UndoChangeMarks = Record<string, [base: number, del: number, was: string]>
export function undoMarks(before?: AppState | null | undefined, after?: AppState | null | undefined): UndoChangeMarks {
  const eb: JsonMap = isMap(before?.edited) ? before.edited : {},
    ea: JsonMap = isMap(after?.edited) ? after.edited : {}
  const out: UndoChangeMarks = {}
  for (const [k, at] of Object.entries(ea)) {
    if (Number(at) === Number(eb[k] || 0)) continue
    out[k] = [Number(eb[k]) || 0, Number(at) || 0, JSON.stringify(editedValue(before, k) ?? null)]
  }
  return out
}
const editedValue = (S: unknown, k: string): unknown => {
  const dot = k.indexOf('.')
  if (dot < 0) return field(S, k)
  const m = field(S, k.slice(0, dot))
  return isMap(m) ? m[k.slice(dot + 1)] : undefined
}
/**
 * In an Undo's draft `s`, after it put things back: marks every setting and plan day of `marks`
 * (undoMarks) that is now exactly what it was before the change, and that nothing changed since.
 */
export function markUndone<T extends AppState | null | undefined>(s: T, marks: unknown): T {
  if (!s || !isMap(marks)) return s
  const ed: JsonMap = isMap(s.edited) ? s.edited : {}
  for (const [k, m] of Object.entries(marks)) {
    const [base, del, was]: unknown[] = Array.isArray(m) ? m : []
    if (typeof del !== 'number' || (Number(ed[k]) || 0) !== del || JSON.stringify(editedValue(s, k) ?? null) !== was)
      continue
    // A pending marker [base, del]: the next change's stamp completes it (settleMarks).
    const mark: UndoMark = [Number(base) || 0, del]
    s.undone = { ...(isMap(s.undone) ? s.undone : {}), [k]: mark }
  }
  return s
}
/**
 * The same for one field `k` of an entry `x` in an Undo's draft: `base` and `del` are the field's
 * stamps before and after the change it undid. Only when nothing changed the field since.
 */
export function markEntryUndone<T>(x: T, k: string, base: unknown, del: number): T {
  if (!isObject(x) || !(del > 0) || fieldTime(x, k) !== del) return x
  const e: JsonMap = x
  e._u = { ...(isMap(e._u) ? e._u : {}), [k]: [Number(base) || 0, del] }
  return x
}

/**
 * Stamps `x`, the new version of an entry whose previous version is `old`, as edited at `now`:
 * its `_ts`, and in `_f` every field that differs from `old`. A new entry gets its `_ts` only.
 * Mutates and returns `x`.
 */
export function stampEntry<T>(old: unknown, value: T, now: number): T {
  if (!isObject(value)) return value
  const x: JsonMap = value
  x._ts = now
  if (!isObject(old)) return value
  const f: JsonMap = isMap(old._f) ? { ...old._f } : {}
  for (const k of new Set([...Object.keys(old), ...Object.keys(x)])) {
    if (ENTRY_META.has(k)) continue
    if (k in old !== k in x || !sameJSON(old[k], x[k])) f[k] = now
  }
  if (Object.keys(f).length) x._f = f
  else delete x._f
  const u = settleMarks(x._u, f, now)
  if (u) x._u = u
  else delete x._u
  return value
}

/**
 * Two versions of one entry: the version edited last (`_ts`; `a` on a tie), with every field the
 * other side changed later (`_f`) taken from that side, removal included. Returns a new object.
 */
export function mergeEntry(a: JsonMap, b: JsonMap): JsonMap {
  const [n, o] = (Number(b?._ts) || 0) > (Number(a?._ts) || 0) ? [b, a] : [a, b]
  const out = clone(n)
  const f: JsonMap = { ...(isMap(o._f) ? o._f : {}) }
  for (const [k, v] of Object.entries(isMap(n._f) ? n._f : {})) if (!((Number(f[k]) || 0) > (Number(v) || 0))) f[k] = v
  const u: JsonMap = {}
  let bumped = 0
  for (const k of new Set([...Object.keys(n), ...Object.keys(o), ...Object.keys(f)])) {
    if (ENTRY_META.has(k)) continue
    const tn = fieldTime(n, k),
      to = fieldTime(o, k)
    const [side, at] = undoPick(tn, undoOf(n._u, k, tn), to, undoOf(o._u, k, to))
    if (side === 'y') {
      if (k in o) out[k] = clone(o[k])
      else delete out[k]
    }
    if (at > Math.max(tn, to)) {
      f[k] = at
      bumped = Math.max(bumped, at)
    }
    const kept =
      side === 'y'
        ? undoOf(o._u, k, at)
        : side === 'x'
          ? undoOf(n._u, k, at)
          : undoOf(n._u, k, at) || undoOf(o._u, k, at)
    if (kept) u[k] = clone(kept)
  }
  if (Object.keys(f).length) out._f = f
  else delete out._f
  if (Object.keys(u).length) out._u = u
  else delete out._u
  const ts = Math.max(Number(a?._ts) || 0, Number(b?._ts) || 0, bumped)
  if (ts) out._ts = ts
  return out
}

/**
 * A settings map whose entries carry their own edit time (`{ …, _ts }`), such as the Structural
 * Balance overrides or the plate-loading choices: every key of either side, and of a key both have, the entry set last — the
 * same rule a routine follows. Taking the newer copy's entry lost a choice made on one device
 * whenever the other had since logged a set; a plain key union brought a cleared entry back
 * from the side that still had it. So a clear is written as a stamped entry, not a delete, and
 * wins like any other edit. On a tie, or with `prefer`, the newer (preferred) side's entry stays.
 */
export function mergeStampedMap(newer: unknown, older: unknown, prefer?: unknown): JsonMap {
  const n: JsonMap = isMap(newer) ? newer : {}
  const o: JsonMap = isMap(older) ? older : {}
  const out = { ...o, ...n }
  if (!prefer) for (const k of Object.keys(o)) if (k in n && stampOf(o[k]) > stampOf(n[k])) out[k] = o[k]
  return out
}

const unitOf = (S: unknown) => (field(S, 'unit') === 'lb' ? 'lb' : 'kg')
const unitStamp = (S: unknown) => Number(field(field(S, 'unitSet'), 'at')) || 0

/**
 * `follow` in the unit of `lead`: converted, or only relabelled when `lead`'s last switch kept the
 * numbers (see the file's header). Returns `follow` itself when the units already agree.
 */
export function inUnitOf<T extends AppState | null | undefined>(follow: T, lead: unknown): T {
  const to = unitOf(lead)
  if (!follow || unitOf(follow) === to) return follow
  if (field(field(lead, 'unitSet'), 'convert') === false) return { ...follow, unit: to }
  return convertStateUnit({ ...follow, unit: unitOf(follow) }, to)
}

/** When the entries of a copy were made — what sinceReset holds against a reset without ids. */
const workoutTime = (w: unknown) =>
  Number(field(w, '_ts')) || Number(field(w, 'end')) || Number(field(w, 'start')) || 0

// What a reset records of the entries it wiped (resetIds), by field: how an entry is named.
const bodyweightKey: KeyFn = (e) => `${field(e, 'd')}|${field(e, 't') ?? ''}`
const RESET_LISTS: Record<string, KeyFn> = {
  workouts: workoutKey,
  routines: idOf,
  customEx: idOf,
  bodyweight: bodyweightKey,
  measurements: bodyweightKey,
  gymCards: idOf,
  equipProfiles: idOf,
  favEx: (x) => x,
}
const RESET_MAPS = ['exNotes', 'barWeights', 'exAliases', 'exShownName', 'programmes', ...STAMPED_MAPS]
/** An entry's name in resetIds: a workout's id (or day and start), a weigh-in's day and time, … */
export const entryKey = (f: string, x: unknown): string => {
  const key = RESET_LISTS[f]
  if (!key) throw new TypeError(`entryKey: no list named ${f}`)
  return String(key(x))
}
// Per field, the most names a reset keeps — far more workouts than anyone logs, and a bound on
// the document all the same. Past it the oldest names go first.
export const RESET_ID_MAX = 20000
const capIds = (xs: string[]) => (xs.length > RESET_ID_MAX ? xs.slice(xs.length - RESET_ID_MAX) : xs)

/** Every field's names from `a` then `b`, each once, capped (see RESET_ID_MAX). */
export function mergeResetIds(a: unknown, b: unknown): ResetIds {
  const out: ResetIds = {}
  for (const f of [...Object.keys(RESET_LISTS), ...RESET_MAPS]) {
    const xs = [...new Set([...list(field(a, f)), ...list(field(b, f))].filter((k) => k != null).map(String))]
    if (xs.length) out[f] = capIds(xs)
  }
  return out
}

/** The names of every entry the given copies hold — what a reset wipes (see the file's header). */
export function resetIdsOf(...copies: unknown[]): ResetIds {
  let out: ResetIds = {}
  for (const S of copies) {
    if (!isObject(S)) continue
    const one: Record<string, unknown[]> = {}
    for (const [f, key] of Object.entries(RESET_LISTS))
      one[f] = list(S[f])
        .filter((x) => x != null)
        .map(key)
    for (const f of RESET_MAPS) one[f] = Object.keys(isMap(S[f]) ? S[f] : {})
    out = mergeResetIds(out, one)
  }
  return out
}

/**
 * What a copy that has not seen a reset still contributes after it (see the file's header): with
 * the reset's `ids`, everything but the entries it wiped; without (a reset from before ids were
 * kept), only the entries made after `at`. The kept loads are those of the workouts that remain.
 */
export function sinceReset(S: JsonMap, at: number, ids: unknown): JsonMap {
  const out = clone(S)
  if (isObject(ids)) {
    for (const [f, key] of Object.entries(RESET_LISTS)) {
      const gone = new Set(list(ids[f]).map(String))
      const xs = S[f]
      if (Array.isArray(xs)) out[f] = clone(xs.filter((x) => x == null || !gone.has(String(key(x)))))
    }
    for (const f of RESET_MAPS) {
      const gone = new Set(list(ids[f]).map(String))
      const m = S[f]
      if (isMap(m)) out[f] = clone(Object.fromEntries(Object.entries(m).filter(([k]) => !gone.has(k))))
    }
  } else {
    const after = (v: unknown) => (Number(v) || 0) > at
    out.workouts = list(S.workouts).filter((w) => w && after(workoutTime(w)))
    out.routines = list(S.routines).filter((r) => r && after(field(r, '_ts')))
    out.customEx = list(S.customEx).filter((c) => c && after(field(c, '_ts')))
    out.bodyweight = list(S.bodyweight).filter((e) => e && after(field(e, 't')))
    out.measurements = list(S.measurements).filter((e) => e && after(field(e, 't')))
    // No time of their own: taken for what they were before the reset, which cleared them.
    out.equipProfiles = []
    out.gymCards = []
    out.favEx = []
    out.exNotes = {}
    out.exAliases = {}
    out.exShownName = {}
    out.programmes = {}
    out.barWeights = {}
    for (const f of STAMPED_MAPS) {
      const m = S[f]
      out[f] = Object.fromEntries(Object.entries(isMap(m) ? m : {}).filter(([, v]) => after(stampOf(v))))
    }
  }
  const ex: Record<string, { w: number; d: unknown }> = {}
  for (const w of list(out.workouts)) {
    for (const e of list(field(w, 'entries'))) {
      const id = field(e, 'id')
      if (id == null || !isObject(e)) continue

      const k = String(id)
      const wt = bestWeightForEntry(e)
      const had = ex[k]
      if (wt > 0 && (!had || beatsWeight(k, wt, had.w))) ex[k] = { w: wt, d: field(w, 'd') }
    }
  }
  out.exWeights = ex
  // The Coach's history is joined, not replaced (mergeCoach), so what this copy said to the Coach
  // before the reset goes here: only lines, log entries and snapshots from after it stay.
  const coach = out.coach
  if (isMap(coach)) {
    for (const f of ['chat', 'log', 'snapshots']) {
      const xs = coach[f]
      if (Array.isArray(xs)) coach[f] = xs.filter((x) => (Number(field(x, 'at')) || 0) > at)
    }
  }

  // The reset copy's settings, plan and unit win whatever this copy's own stamps say (the file's
  // header): stamps from before the reset would otherwise outrank the fresh profile's defaults,
  // a unit switch made long ago would bring the old unit back over the reset's.
  delete out.edited
  delete out.undone
  delete out.unitSet
  return out
}

// ---- Deletions (`deleted`) ------------------------------------------------------------------
//
//   S.deleted = { workouts: { <key>: at }, routines: {…}, customEx, bodyweight, gymCards,
//                 equipProfiles, favEx }
//
// A positive `at` is when the entry was removed on some device; a negative one (-at) is when it
// was added back after such a removal (a favourite starred again). The store writes them on every
// change (stampDeletions, useStore update) and the merge honours them (applyDeletions): a removal
// beats any copy of the entry edited before it, so a device that was offline for a week no longer
// brings back the workout, routine or custom exercise deleted meanwhile. An edit made after the
// removal (the entry's own `_ts`, a weigh-in's `t`) keeps it, as does an add-back stamped later.
const DEL_LISTS: Record<string, KeyFn> = {
  workouts: workoutKey,
  routines: idOf,
  customEx: idOf,
  bodyweight: (e) => field(e, 'd'),
  measurements: (e) => field(e, 'd'),
  gymCards: idOf,
  equipProfiles: idOf,
  favEx: (x) => x,
}
// When an entry was last edited, to hold against a removal. Entries with no time of their own
// (favourites, and cards and profiles saved before they were stamped) count as older than any
// removal.
const DEL_TIME: Record<string, ((x: unknown) => number) | undefined> = {
  workouts: workoutTime,
  routines: (x) => Number(field(x, '_ts')) || 0,
  customEx: (x) => Number(field(x, '_ts')) || 0,
  bodyweight: (e) => Number(field(e, 't')) || 0,
  measurements: (e) => Number(field(e, 't')) || 0,
  gymCards: (x) => Number(field(x, '_ts')) || 0,
  equipProfiles: (x) => Number(field(x, '_ts')) || 0,
}
// Per field, the most stamps kept; past it the oldest go first.
export const DELETED_MAX = 5000
const capStamps = (m: JsonMap) => {
  const ks = Object.keys(m)
  if (ks.length <= DELETED_MAX) return m
  ks.sort((x, y) => Math.abs(Number(m[x])) - Math.abs(Number(m[y])))
  for (const k of ks.slice(0, ks.length - DELETED_MAX)) delete m[k]
  return m
}

/**
 * Records in `next.deleted` every entry `prev` had and `next` no longer has, at `now`, and marks
 * as added back (`-now`) any entry `next` brought in again whose removal was on record (and any
 * favourite starred). Mutates and returns `next`; adds no `deleted` when there is nothing to record.
 */
export function stampDeletions<T>(prev: unknown, value: T, now = Date.now()): T {
  if (!isObject(value)) return value
  const next: JsonMap = value
  const del: JsonMap = isMap(next.deleted) ? next.deleted : {}
  let touched = false
  for (const [f, key] of Object.entries(DEL_LISTS)) {
    const before = list(field(prev, f)),
      after = list(next[f])
    if (before === after) continue
    const have = new Set(after.filter((x) => x != null).map((x) => String(key(x))))
    const delF = del[f]
    const m: JsonMap = isMap(delF) ? delF : {}
    let changed = false
    const time = DEL_TIME[f] || (() => 0)
    for (const x of before) {
      if (x == null) continue
      const k = String(key(x))
      // Never stamped before the entry's own time: a removal is always after what it removed,
      // whatever this device's clock says (stampChange).
      if (!have.has(k)) {
        m[k] = Math.max(now, time(x) + 1)
        changed = true
      }
    }
    // Added back: only a key this change brought in, not every key the copy merely still holds.
    // A copy keeps an entry whose removal it has on record when that entry was edited after the
    // removal (applyDeletions); re-stamping it as added back on any unrelated change made the
    // stale copy outrank a later removal from another device, and the entry came back everywhere.
    // A favourite has no edit time of its own, so a star is always stamped: a device that never
    // saw the earlier unstar must still win against it with the star it set later.
    const had = new Set(before.filter((x) => x != null).map((x) => String(key(x))))
    for (const k of have) {
      if (had.has(k)) continue
      if (k in m ? Number(m[k]) > 0 : f === 'favEx') {
        m[k] = -now
        changed = true
      }
    }
    if (changed) {
      del[f] = capStamps(m)
      touched = true
    }
  }
  if (touched) next.deleted = del
  return value
}

// Whether removal record `v` replaces `cur`: the later stamp, and on a tie the add-back.
const laterDel = (v: unknown, cur: unknown) => {
  const x = Number(v) || 0,
    y = Number(cur) || 0
  return Math.abs(x) > Math.abs(y) || (Math.abs(x) === Math.abs(y) && x < y)
}
/** Both copies' records of removals: per entry, the later stamp. */
export function mergeDeletions(a: unknown, b: unknown): Record<string, JsonMap> | null {
  const out: Record<string, JsonMap> = {}
  for (const f of Object.keys(DEL_LISTS)) {
    const left = field(a, f),
      right = field(b, f)
    const x: JsonMap = isMap(left) ? left : {},
      y: JsonMap = isMap(right) ? right : {}
    const m = { ...x }
    // On equal stamps the add-back (negative) wins, whichever copy is first: two devices whose
    // clocks were lifted from the same stamp can record an Undo and a removal at the same time,
    // and a first-wins tie kept a different record on each side (QA 2026-10-06).
    for (const [k, v] of Object.entries(y)) if (!(k in m) || laterDel(v, m[k])) m[k] = v
    if (Object.keys(m).length) out[f] = capStamps(m)
  }
  return Object.keys(out).length ? out : null
}

/**
 * `S` without the entries `deleted` says were removed after they were last edited. Returns the
 * removed workouts too (their kept loads need a second look). Mutates `S`.
 */
function applyDeletions(S: JsonMap, deleted: Record<string, JsonMap> | null): unknown[] {
  const gone: unknown[] = []
  if (!deleted) return gone
  for (const [f, key] of Object.entries(DEL_LISTS)) {
    const m = deleted[f]
    const xs = S[f]
    if (!isMap(m) || !Array.isArray(xs)) continue
    const time = DEL_TIME[f] || (() => 0)
    S[f] = xs.filter((x) => {
      if (x == null) return true
      const at = Number(m[String(key(x))]) || 0
      const drop = at > 0 && at >= time(x)
      if (drop && f === 'workouts') gone.push(x)
      return !drop
    })
  }
  return gone
}

// ---- Edit stamps (`edited`) -----------------------------------------------------------------
//
//   S.edited = { restSec: at, queue: at, rotation: at, 'week.3': at, 'dayPlan.2026-10-08': at, … }
//
// When each setting, and each day of the plan, was last changed on some device. The store writes
// them on every change (stampEdits, useStore update) and the merge takes each one from the copy
// that changed it last (applyEdits) rather than the whole lot from the copy that changed anything
// last: Wednesday set on an offline phone survives the weigh-in the desktop logged meanwhile, and
// a rotation pass refilled on the phone survives a setting flipped on the desktop. Fields with a
// merge of their own are not stamped here; a field nobody stamped follows the newer copy, as before.
const OWN_MERGE = new Set([
  '_ts',
  '_rev',
  '_wid',
  '_wids',
  '_unstamped',
  '_prior',
  'active',
  'unit',
  'unitSet',
  'resetAt',
  'resetIds',
  'deleted',
  'edited',
  'undone',
  'routineOrder',
  'workouts',
  'routines',
  'customEx',
  'equipProfiles',
  'gymCards',
  'bodyweight',
  'measurements',
  'favEx',
  'exWeights',
  'balanceOverrides',
  'loadKind',
  'plates',
  'dbLoad',
  'dumbbells',
  'stackWeights',
  'exUnit',
  'dayNotes',
  'dayPhotos',
  'exMerged',
  'exGym',
  'sessionTargets',
  'exMedia',
  'recoverySessions',
  'gymNotes',
  'journalFolders',
  'dayForm',
  'activities',
])
// Stamped per key instead of whole: one day of the plan, one exercise's note or bar, one programme
// (lib/programmes.js; the running one, `programme`, is a plain setting).
// `modules` (lib/modules.js): one switch per feature area, so Body off on the phone and Motivation off
// on the laptop both hold.
// bandEx (lib/bands.js): which exercises use bands, per exercise like exNotes.
const PER_KEY = new Set([
  'week',
  'dayPlan',
  'exNotes',
  'barWeights',
  'exAliases',
  'exShownName',
  'programmes',
  'modules',
  'bandEx',
])
// The order of the routines, as the list shows them, is a choice of its own (`edited.routineOrder`):
// a reorder on one device was lost to the other's whole copy whenever that one was newer.
export const ORDER_KEY = 'routineOrder'
// Whether two lists hold the routines both have in a different order (added or removed ones aside).
export function orderMoved(a: unknown, b: unknown): boolean {
  const ida = list(a)
      .map(idOf)
      .filter((id) => id != null),
    idb = list(b)
      .map(idOf)
      .filter((id) => id != null)
  const inA = new Set(ida),
    inB = new Set(idb)
  return JSON.stringify(ida.filter((id) => inB.has(id))) !== JSON.stringify(idb.filter((id) => inA.has(id)))
}
// A per-key stamp of a key neither copy holds any more is dropped after this long.
const EDIT_KEEP_MS = 180 * 86400000
const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y)

/**
 * Stamps in `next.edited` every field (and every day of the plan, note, bar weight) that differs
 * from `prev`, at `now`. Mutates and returns `next`.
 */
export function stampEdits<T>(prev: unknown, value: T, now = Date.now()): T {
  if (!isObject(value)) return value
  const next: JsonMap = value
  const ed: JsonMap = isMap(next.edited) ? next.edited : {}
  let touched = false
  for (const k of new Set([...Object.keys(isObject(prev) ? prev : {}), ...Object.keys(next)])) {
    if (OWN_MERGE.has(k)) continue
    const p = field(prev, k),
      n = next[k]
    if (PER_KEY.has(k)) {
      const pm: JsonMap = isMap(p) ? p : {},
        nm: JsonMap = isMap(n) ? n : {}
      if (p === n) continue
      for (const s of new Set([...Object.keys(pm), ...Object.keys(nm)])) {
        if (s in pm !== s in nm || !same(pm[s], nm[s])) {
          ed[`${k}.${s}`] = now
          touched = true
        }
      }
    } else if (p !== n && !same(p, n)) {
      ed[k] = now
      touched = true
    }
  }
  if (isObject(prev) && prev.routines !== next.routines && orderMoved(prev.routines, next.routines)) {
    ed[ORDER_KEY] = now
    touched = true
  }
  // An own accent colour is one choice made in two fields: picking a new colour while the own
  // colour is already on changes only accentCustom, and a preset picked earlier on another device
  // then kept `accent` and won (QA 2026-10-06). Either one changed to an own colour stamps both.
  if (touched && next.accent === 'custom' && (ed.accent === now || ed.accentCustom === now)) {
    ed.accent = now
    ed.accentCustom = now
  }
  if (touched) {
    for (const [k, at] of Object.entries(ed)) {
      const dot = k.indexOf('.')
      if (dot < 0 || now - Number(at) < EDIT_KEEP_MS) continue
      const m = next[k.slice(0, dot)]
      if (!isMap(m) || !(k.slice(dot + 1) in m)) delete ed[k]
    }
    next.edited = ed
  }
  // An Undo's markers (see "Undo" above): completed with this change's stamp, or dropped once
  // their setting moved on.
  if ('undone' in next) {
    const u = settleMarks(next.undone, ed, now)
    if (u) next.undone = u
    else delete next.undone
  }
  return value
}

/** Both copies' edit stamps: per key, the later one. */
export function mergeEdits(a: unknown, b: unknown): JsonMap | null {
  const x: JsonMap = isMap(a) ? a : {},
    y: JsonMap = isMap(b) ? b : {}
  const out = { ...x }
  for (const [k, v] of Object.entries(y)) if (!((Number(out[k]) || 0) >= (Number(v) || 0))) out[k] = v
  return Object.keys(out).length ? out : null
}

/**
 * Into `out` (a merge built from `n`, the newer copy), every stamped field and plan day from the
 * copy that changed it last, removal included. A tie (but one an Undo wins, undoPick) or a field
 * nobody stamped stays as it is.
 */
function applyEdits(out: JsonMap, n: JsonMap, o: JsonMap): Record<string, number> {
  const en: JsonMap = isMap(n.edited) ? n.edited : {},
    eo: JsonMap = isMap(o.edited) ? o.edited : {}
  const bumps: Record<string, number> = {}
  for (const k of new Set([...Object.keys(en), ...Object.keys(eo)])) {
    const tn = Number(en[k]) || 0,
      to = Number(eo[k]) || 0
    const un = undoOf(n.undone, k, tn),
      uo = undoOf(o.undone, k, to)
    if (tn === to && !un === !uo) continue
    // An Undo's marker can hand the field to the side whose stamp is older (see "Undo" above).
    const [side, at] = undoPick(tn, un, to, uo)
    if (at > Math.max(tn, to)) bumps[k] = at
    const src = side === 'y' ? o : n
    const dot = k.indexOf('.')
    if (dot < 0) {
      if (OWN_MERGE.has(k) || PER_KEY.has(k)) continue
      if (k in src) out[k] = clone(src[k])
      else delete out[k]
      continue
    }
    const f = k.slice(0, dot),
      s = k.slice(dot + 1)
    if (!PER_KEY.has(f)) continue
    const fromF = src[f],
      outF = out[f]
    const from: JsonMap = isMap(fromF) ? fromF : {}
    let into: JsonMap
    if (isMap(outF)) into = outF
    else out[f] = into = {}

    if (s in from) into[s] = clone(from[s])
    else delete into[s]
  }
  return bumps
}

// `prefer` names the side whose settings, plan and per-exercise config win regardless of `_ts`:
// on sign-in the server's profile is the truth and the device only contributes the entries it
// logged while signed out. Without it the newer copy decides, as for a conflict between devices.
export interface MergeOptions {
  prefer?: 'a' | 'b' | null
}
export function mergeStates(a0: AppState, b0: AppState | null | undefined, opts?: MergeOptions): AppState
export function mergeStates(a0: AppState | null | undefined, b0: AppState, opts?: MergeOptions): AppState
export function mergeStates(
  a0: AppState | null | undefined,
  b0: AppState | null | undefined,
  opts?: MergeOptions,
): AppState | null | undefined
export function mergeStates(
  a0?: AppState | null | undefined,
  b0?: AppState | null | undefined,
  { prefer }: MergeOptions = {},
): AppState | null | undefined {
  if (!a0) return b0 ? clone(b0) : b0
  if (!b0) return clone(a0)
  let a: JsonMap = a0,
    b: JsonMap = b0
  // A reset seen by one copy only: the other keeps what was made after it, and the reset copy
  // decides the rest (the file's header).
  let side: 'a' | 'b' = prefer === 'a' || prefer === 'b' ? prefer : newerOf(a, b) === a ? 'a' : 'b'
  const ra = Number(a.resetAt) || 0,
    rb = Number(b.resetAt) || 0
  if (!prefer) {
    if (ra > rb) {
      b = sinceReset(b, ra, a.resetIds)
      side = 'a'
    } else if (rb > ra) {
      a = sinceReset(a, rb, b.resetIds)
      side = 'b'
    }
  }
  // The reset stamp only moves forward, with the names it wiped. With `prefer` it is the
  // preferred side's: a reset made on a guest copy, or on a phone in local mode, wiped that copy,
  // not the account it signs in to — carried over, it made every other device of the account drop
  // its unsent settings and plan as if the account had been reset (a backup import keeps the
  // stamp of the copy it replaces on its own, keepReset).
  const resetAt = prefer ? (prefer === 'a' ? ra : rb) : Math.max(ra, rb)
  const resetIds = prefer
    ? (prefer === 'a' ? a0 : b0).resetIds || null
    : ra === rb
      ? a0.resetIds || b0.resetIds
        ? mergeResetIds(a0.resetIds, b0.resetIds)
        : null
      : (ra > rb ? a0 : b0).resetIds || null
  // One unit before anything is compared.
  let lead: JsonMap | null = null
  if (unitOf(a) !== unitOf(b)) {
    lead = prefer || unitStamp(a) === unitStamp(b) ? (side === 'a' ? a : b) : unitStamp(a) > unitStamp(b) ? a : b
    if (lead === a) b = inUnitOf(b, a)
    else a = inUnitOf(a, b)
  }
  const n = side === 'a' ? a : b
  const o = n === a ? b : a
  const out = clone(n)
  // The unit is the lead's by now; so is the record of choosing it.
  const unitBy = lead || (unitStamp(a) >= unitStamp(b) ? a : b)
  if (unitBy.unitSet) out.unitSet = clone(unitBy.unitSet)
  let workouts: JsonMap[] = unionById(n.workouts, o.workouts, workoutKey).map(clone).filter(isObject)
  // A workout edited after it was logged keeps the version edited last, whichever copy is newer
  // as a whole — the same rule as a routine's. `editedBy` notes, per exercise, the copies whose
  // edit of its sets was kept, for the kept loads below. `prefer` (sign-in) keeps the preferred
  // side's version as it is.
  const editedBy = new Map<unknown, Set<unknown>>()
  const editors = (id: unknown) => {
    let s = editedBy.get(id)
    if (!s) editedBy.set(id, (s = new Set()))
    return s
  }
  if (!prefer) {
    const mine = new Set(list(n.workouts).map(workoutKey))
    const other = new Map(list(o.workouts).map((w) => [workoutKey(w), w]))
    workouts = workouts.map((w) => {
      const key = workoutKey(w)
      const alt = mine.has(key) ? other.get(key) : null
      if (!isObject(alt)) return w
      // Field by field (mergeEntry): the sets from the side that edited them last, the note from
      // the side that edited it last.
      const kept = mergeEntry(w, alt)
      const [last, first, byLast, byFirst] =
        (Number(alt._ts) || 0) > (Number(w._ts) || 0) ? [alt, w, o, n] : [w, alt, n, o]
      if (
        (Number(last._ts) || 0) !== (Number(first._ts) || 0) &&
        JSON.stringify(last.entries) !== JSON.stringify(first.entries)
      ) {
        const by = JSON.stringify(kept.entries) === JSON.stringify(first.entries) ? byFirst : byLast
        for (const e of [...list(kept.entries), ...list(w.entries), ...list(alt.entries)]) {
          const id = field(e, 'id')
          if (id == null) continue
          editors(id).add(by.exWeights)
        }
      }
      return kept
    })
  }
  // Of a workout both copies have, the kept version's media list gains the other's extras — with
  // `prefer` too: signing in must not drop a photo added while signed out any more than a
  // conflict may.
  {
    const nBy = new Map(list(n.workouts).map((w) => [workoutKey(w), w]))
    const oBy = new Map(list(o.workouts).map((w) => [workoutKey(w), w]))
    for (const w of workouts) {
      const key = workoutKey(w)
      const x = nBy.get(key),
        y = oBy.get(key)
      if (x && y) {
        mergeWorkoutMedia(w, x)
        mergeWorkoutMedia(w, y)
      }
    }
  }
  workouts.sort(byDayStart)
  out.workouts = workouts
  for (const f of ['routines', 'customEx', 'equipProfiles', 'gymCards']) {
    if (list(n[f]).length || list(o[f]).length)
      out[f] = (f === 'routines' ? unionByNeighbours : unionById)(n[f], o[f]).map(clone)
  }
  // The routines in the order chosen last (`edited.routineOrder`), the newer copy's without a
  // stamp to tell; one only the other copy has still goes next to its neighbour there. Each entry
  // is still the newer copy's version here, merged with the other's below.
  if (
    !prefer &&
    out.routines &&
    (Number(field(o.edited, ORDER_KEY)) || 0) > (Number(field(n.edited, ORDER_KEY)) || 0)
  ) {
    const mine = new Map(
      list(n.routines)
        .filter((r) => idOf(r) != null)
        .map((r) => [idOf(r), r]),
    )
    out.routines = unionByNeighbours(o.routines, n.routines).map((r) =>
      clone(idOf(r) != null && mine.has(idOf(r)) ? mine.get(idOf(r)) : r),
    )
  }
  // A routine edited on both sides keeps the version edited last. Taking the newer copy's
  // version dropped a plan edit made on one device whenever the other had since logged a set or
  // flipped a setting — its whole copy was newer, its version of that routine was not. `prefer`
  // (sign-in) keeps the preferred side's plan as it is.
  // Field by field (mergeEntry): a routine's sets changed on one device and its name on the other
  // are both kept. The same for a custom exercise (a photo added on one device survives a rename
  // on the other), an equipment profile and a gym card.
  if (!prefer) {
    for (const f of ['routines', 'customEx', 'equipProfiles', 'gymCards']) {
      if (!out[f]) continue
      const other = new Map(
        list(o[f])
          .filter((x) => idOf(x) != null)
          .map((x) => [idOf(x), x]),
      )
      out[f] = list(out[f]).map((x) => {
        const alt = idOf(x) != null && other.get(idOf(x))
        return isObject(alt) && isObject(x) ? mergeEntry(x, alt) : x
      })
    }
  }
  out.bodyweight = mergeBodyweight(n.bodyweight, o.bodyweight, dailyModeOf(out)).map(clone)
  // A day's body measurements are one check-in, kept and merged the way a weigh-in is.
  if (list(n.measurements).length || list(o.measurements).length)
    out.measurements = mergeBodyweight(n.measurements, o.measurements).map(clone)
  if (list(n.favEx).length || list(o.favEx).length) out.favEx = [...new Set([...list(n.favEx), ...list(o.favEx)])]
  // What either device removed stays removed (the `deleted` section above). A workout taken out
  // this way leaves its exercises' kept loads to be read again, as an edit of it would: from the
  // merged history and from the deleting copy's own, which already let go of what it held.
  // With `prefer` only the preferred side's removals count: a guest's are about the guest's own
  // entries, and keyed by day (weigh-ins) or exercise (favourites) they also named the account's
  // weigh-in of that day and its favourite, which the guest never had.
  const deleted = prefer
    ? mergeDeletions(prefer === 'a' ? a.deleted : b.deleted, null)
    : mergeDeletions(a.deleted, b.deleted)
  for (const w of applyDeletions(out, deleted)) {
    const k = String(workoutKey(w))
    const by = [n, o]
      .filter((S) => Number(field(field(S.deleted, 'workouts'), k)) > 0)
      .map((S) => S.exWeights)
    for (const e of list(field(w, 'entries'))) {
      const id = field(e, 'id')
      if (id == null) continue
      const set = editors(id)
      for (const src of by) set.add(src)
    }
  }
  const exWeights = clone(mergeExWeights(n.exWeights, o.exWeights))
  for (const [id, sources] of editedBy) {
    const kept = correctedExWeight(String(id), list(out.workouts), sources)
    if (kept) exWeights[String(id)] = clone(kept)
    else delete exWeights[String(id)]
  }
  out.exWeights = exWeights
  for (const f of ['exNotes', 'barWeights', 'exAliases', 'exShownName', 'programmes', 'modules']) {
    if (n[f] || o[f]) out[f] = clone({ ...(isObject(o[f]) ? o[f] : {}), ...(isObject(n[f]) ? n[f] : {}) })
  }
  // The plate-loading choices (lib/plates.js) are stamped the same way: an exercise's loading and
  // a unit's plate inventory are each one choice, made on one device, that a later set logged on
  // the other must not undo.
  for (const f of STAMPED_MAPS) {
    if (n[f] || o[f]) out[f] = clone(mergeStampedMap(n[f], o[f], prefer))
  }
  // Each stamped setting and plan day from the copy that changed it last (the `edited` section
  // above). `prefer` (sign-in) keeps the preferred side's, stamps and all.
  if (!prefer) {
    const bumps = applyEdits(out, n, o)
    const edited = mergeEdits(n.edited, o.edited)
    if (edited) {
      Object.assign(edited, bumps)
      out.edited = edited
    } else delete out.edited
    // An Undo's markers that still describe the merged stamp of their setting.
    const undone: JsonMap = {}
    for (const k of new Set([
      ...Object.keys(isMap(n.undone) ? n.undone : {}),
      ...Object.keys(isMap(o.undone) ? o.undone : {}),
    ])) {
      const at = Number(edited?.[k]) || 0
      const m = undoOf(n.undone, k, at) || undoOf(o.undone, k, at)
      if (m && !(k in bumps)) undone[k] = clone(m)
    }
    if (Object.keys(undone).length) out.undone = undone
    else delete out.undone
    // The Coach's conversation, log and Undo snapshots from both copies (mergeCoach), whichever
    // changed `coach` last.
    if (isMap(out.coach)) {
      const other = sameJSON(out.coach, n.coach) ? o.coach : n.coach
      if (isMap(other)) out.coach = mergeCoach(out.coach, other)
    }
  }
  // The monthly challenges (lib/challenges.js): a badge earned on either device stays earned.
  const challenges = mergeChallenges(n.challenges, o.challenges)
  if (challenges) out.challenges = challenges
  if (deleted) out.deleted = deleted
  else delete out.deleted
  out._ts = Math.max(Number(a._ts) || 0, Number(b._ts) || 0)
  if (resetAt) out.resetAt = resetAt
  if (resetIds) out.resetIds = resetIds
  else delete out.resetIds
  delete out._rev
  delete out._wid
  delete out._wids
  delete out._unstamped // the server's own notes (api/sync-stamps.js), never a client's
  delete out._prior
  // The accent fields end up in CSS: whatever either copy brought, only a clean value goes on.
  sanitizeAccent(out)
  // The day's value of a day with several weigh-ins follows the daily-value setting as merged.
  settleAll(out)
  // An exercise merged into another on either copy (#656, lib/exercise-merge.js exMerged): what
  // the other copy still logged against it moves over too.
  applyExerciseMerges(out)
  return out
}

/**
 * `next` replacing `cur` wholesale (a backup import, a reset) never takes the reset stamp back:
 * the later `resetAt` stays, with its names — a restored backup that carried none would otherwise
 * be taken, on every device that saw the reset, for a copy from before it and wiped again.
 * Mutates and returns `next`.
 */
export function keepReset<T extends AppState | null | undefined>(cur: AppState | null | undefined, next: T): T {
  if (!next || typeof next !== 'object') return next
  const rc = Number(cur?.resetAt) || 0,
    rn = Number(next.resetAt) || 0
  if (cur && rc > rn) {
    next.resetAt = cur.resetAt
    if (cur.resetIds) next.resetIds = clone(cur.resetIds)
    else delete next.resetIds
  } else if (cur && rc && rc === rn && (cur.resetIds || next.resetIds)) {
    next.resetIds = mergeResetIds(cur.resetIds, next.resetIds)
  }
  return next
}

// ---- A restored backup ------------------------------------------------------------------------
//
// A backup brought back over the profile (Settings, Import) is a deliberate add-back: the main way
// to undo a mistake. Its entries are older than any removal recorded since it was made, so the
// merge used to delete them again (the removal record outlived the restore), at once with "Merge
// them in" and on the next conflict of any other device with "Replace". And a device with an older
// unsent setting change won over the restored settings, which carried no stamp. So a restore marks
// every entry it holds whose removal is on record (here or in `others`) as added back at `now`,
// stamps its settings, plan days and plans as changed at `now`, and keeps the record of removals.

/** Stamps `next`, a restored backup, as described above. Mutates and returns `next`. */
export function stampRestore<T extends AppState | null | undefined>(
  value: T,
  others: (AppState | null | undefined)[] = [],
  now = Date.now(),
): T {
  if (!value || typeof value !== 'object') return value
  const next: JsonMap = value
  let merged = mergeDeletions(next.deleted, null)
  for (const o of others) merged = mergeDeletions(merged, o?.deleted)
  const del = merged || {}
  for (const [f, key] of Object.entries(DEL_LISTS)) {
    const m = del[f]
    if (!isMap(m)) continue
    for (const x of list(next[f])) {
      if (x == null) continue
      const k = String(key(x))
      if (Number(m[k]) > 0) m[k] = -now
    }
  }
  if (Object.keys(del).length) next.deleted = del
  else delete next.deleted
  const ed: JsonMap = isMap(next.edited) ? { ...next.edited } : {}
  for (const k of Object.keys(next)) if (!OWN_MERGE.has(k) && !PER_KEY.has(k)) ed[k] = now
  for (const f of PER_KEY) {
    for (const S of [next, ...others]) {
      const m = field(S, f)
      for (const s of Object.keys(isMap(m) ? m : {})) ed[`${f}.${s}`] = now
    }
  }
  ed[ORDER_KEY] = now
  next.edited = ed
  for (const f of ['routines', 'customEx']) for (const x of list(next[f])) if (isObject(x)) x._ts = now
  return value
}

/**
 * A backup that replaces the profile ("Replace anyway", or an import with nothing to ask about) is
 * stamped like a reset of what it replaced, on top of stampRestore: every entry this device or the
 * server held that the backup lacks is recorded as removed at `now`, and every field of an entry
 * the backup holds in another version is stamped at `now`, and so is a stamped settings entry
 * (balance, loading, plates) it sets differently. A device that still had an unsent change from
 * before the replace used to bring the replaced workouts back with its merge, and its older edit
 * of an entry won over the backup's version. A change made after the replace (a later stamp) still
 * wins, and an entry only that device knew of is not named, so it stays. `others` are the copies
 * the replace knew: this device's and the server's. Mutates and returns `next`.
 */
export function stampReplace<T extends AppState | null | undefined>(
  value: T,
  others: (AppState | null | undefined)[] = [],
  now = Date.now(),
): T {
  if (!value || typeof value !== 'object') return value
  const next: JsonMap = value
  const known: JsonMap = {}
  for (const f of Object.keys(DEL_LISTS)) known[f] = others.flatMap((o) => list(field(o, f))).filter((x) => x != null)
  stampDeletions(known, next, now)
  for (const f of ['workouts', 'routines', 'customEx', 'equipProfiles', 'gymCards']) {
    const versions = new Map<unknown, JsonMap[]>()
    for (const o of others)
      for (const x of list(field(o, f)))
        if (isObject(x) && x.id != null) versions.set(x.id, [...(versions.get(x.id) || []), x])
    for (const x of list(next[f])) {
      if (!isObject(x) || x.id == null || !versions.has(x.id)) continue
      const fields: JsonMap = isMap(x._f) ? { ...x._f } : {}
      let moved = false
      for (const old of versions.get(x.id) || []) {
        for (const k of new Set([...Object.keys(old), ...Object.keys(x)])) {
          if (ENTRY_META.has(k)) continue
          if (k in old !== k in x || !sameJSON(old[k], x[k])) {
            fields[k] = now
            moved = true
          }
        }
      }
      if (!moved) continue
      x._f = fields
      delete x._u
      x._ts = Math.max(Number(x._ts) || 0, now)
    }
  }
  for (const f of STAMPED_MAPS) {
    const m = next[f]
    if (!isMap(m)) continue
    for (const [k, v] of Object.entries(m)) {
      if (!isMap(v)) continue
      if (
        others.some((o) => {
          const om = field(o, f)
          const ov = isMap(om) ? om[k] : undefined
          return isMap(om) && k in om && !sameJSON({ ...(isObject(ov) ? ov : {}), _ts: 0 }, { ...v, _ts: 0 })
        })
      )
        v._ts = Math.max(stampOf(v), now)
    }
  }
  return value
}

// ---- One causal time per change ---------------------------------------------------------------
//
// Every stamp above is a wall-clock time, compared between devices. A phone whose clock runs
// behind stamped its later change before the change it had already seen, and lost to it on the
// next merge: its setting, its routine edit, its delete reverted, silently, on every device. So a
// change is stamped after every stamp the copy it was made on carries (stampChange): a change
// made after seeing another always wins over it, whatever either clock says. Only changes neither
// device had seen are still ordered by their clocks.

/** The latest stamp a copy carries: its `_ts`, every setting, removal and entry stamp. */
export function highestStamp(S: unknown): number {
  let m = 0
  const see = (v: unknown) => {
    const n = Math.abs(Number(v) || 0)
    if (n > m) m = n
  }
  if (!isObject(S)) return 0
  see(S._ts)
  see(field(S.unitSet, 'at'))
  see(S.resetAt)
  if (isMap(S.edited)) for (const v of Object.values(S.edited)) see(v)
  if (isMap(S.deleted)) for (const f of Object.values(S.deleted)) if (isMap(f)) for (const v of Object.values(f)) see(v)
  for (const f of ['workouts', 'routines', 'customEx', 'equipProfiles', 'gymCards']) {
    for (const x of list(S[f])) {
      if (!isObject(x)) continue
      see(x._ts)
      if (isMap(x._f)) for (const v of Object.values(x._f)) see(v)
    }
  }
  for (const f of STAMPED_MAPS) {
    const sm = S[f]
    if (isMap(sm)) for (const v of Object.values(sm)) see(stampOf(v))
  }
  for (const e of [...list(S.bodyweight), ...list(S.measurements)]) if (isObject(e)) see(e.t)
  return m
}

/**
 * Stamps everything the change from `prev` to `next` touched, at one time that comes after every
 * stamp `prev` carries (and `wall`, this device's clock): routines, custom exercises, workouts a
 * screen re-stamped (stampWorkout), removals, settings and plan days. Mutates `next`; returns
 * the time used, for the copy's own `_ts`.
 */
export function stampChange(prev?: AppState | null | undefined, value?: AppState | null | undefined, wall = Date.now()): number {
  const now = Math.max(Number(wall) || 0, highestStamp(prev) + 1)
  if (!value || typeof value !== 'object') return now
  const next: JsonMap = value
  const before = new Map(
    list(field(prev, 'workouts'))
      .filter(isObject)
      .filter((w) => w.id != null)
      .map((w) => [w.id, w]),
  )
  for (const w of list(next.workouts)) {
    if (!isObject(w) || w.id == null || w._ts == null) continue
    const old = before.get(w.id)
    if (!old || w._ts === old._ts) continue
    // A save that changed nothing is not an edit: it keeps the stamp it had. Re-stamped, the
    // untouched copy outlived a removal made in between on another device and came back with
    // whatever field another copy had changed before that removal, but only when those two met
    // first (sync-merge.property.test.ts: three copies, one deleting).
    if (sameEntry(old, w)) {
      if (old._ts == null) delete w._ts
      else w._ts = old._ts
      continue
    }
    stampEntry(old, w, now)
  }
  // Settings maps whose entries carry their own stamp (mergeStampedMap): an entry the change
  // re-stamped takes the change's time.
  for (const f of STAMPED_MAPS) {
    const pf = field(prev, f),
      nf = next[f]
    const p: JsonMap = isMap(pf) ? pf : {},
      n = isMap(nf) ? nf : null
    if (!n) continue
    for (const [k, v] of Object.entries(n)) if (isMap(v) && v._ts != null && stampOf(v) !== stampOf(p[k])) v._ts = now
  }
  // A weigh-in the change logged or corrected (its `t` moved): the newer entry of a day wins the
  // merge (mergeBodyweight), so it takes the change's time like any other stamp. One whose weight
  // only a unit switch converted keeps its own.
  for (const f of ['bodyweight', 'measurements']) {
    const before = new Map(
      list(field(prev, f))
        .filter(isObject)
        .filter((e) => e.d != null)
        .map((e) => [e.d, e]),
    )
    for (const e of list(next[f])) {
      if (!isObject(e) || e.d == null || e.t == null) continue
      const old = before.get(e.d)
      if (old && old.t === e.t) continue
      const was = Number(e.t) || 0
      e.t = Math.max(was, now)
      // A day with several weigh-ins (lib/weigh-ins.js): the readings and removals this change
      // made take the same time, so the day's `t` stays the one its readings explain (an older
      // app's edit is told apart by exactly that, absorbLegacyEdit).
      if (f !== 'bodyweight' || !Array.isArray(e.ins) || e.t === was) continue
      const prior = new Map(
        list(old?.ins)
          .filter(isObject)
          .filter((r) => r.id != null)
          .map((r) => [String(r.id), r]),
      )
      for (const r of e.ins) {
        if (!isObject(r)) continue
        const p = prior.get(String(r.id))
        if (!p || p.t !== r.t || p.w !== r.w || p.at !== r.at) r.t = e.t
      }
      const gone = e.gone
      if (isMap(gone))
        for (const k of Object.keys(gone)) if (Number(gone[k]) !== Number(field(old?.gone, k))) gone[k] = e.t
    }
  }
  // A routine put back by an Undo keeps the edit time it had: what puts it back is the add-back
  // on record (stampDeletions), not an edit of it. Stamped as edited now, it was the newer version
  // to an older app's merge (v1.3.9 keeps a routine whole, by `_ts`), and a rename made there
  // offline was lost to the Undo. Only a routine removed after its last edit counts, and one that
  // never had an edit time (the seed's, a template's, one from before stamps) stays without one.
  const goneRoutines = field(field(prev, 'deleted'), 'routines')
  const gone: JsonMap = isMap(goneRoutines) ? goneRoutines : {}
  const putBack = (r: JsonMap) =>
    Number(gone[String(r.id)]) > 0 &&
    (!(Number(r._ts) > 0) || Number(r._ts) < Number(gone[String(r.id)])) &&
    !list(field(prev, 'routines')).some((x) => idOf(x) === r.id)
  stampRoutines(prev?.routines, next.routines, now, putBack)
  stampCustomEx(prev?.customEx, next.customEx, now)
  stampEntries(prev?.equipProfiles, next.equipProfiles, now)
  stampEntries(prev?.gymCards, next.gymCards, now)
  stampDeletions(prev, next, now)
  stampEdits(prev, next, now)
  return now
}

const sameRoutine = (a: JsonMap, b: JsonMap) =>
  JSON.stringify({ ...a, _ts: 0, _f: 0, _u: 0 }) === JSON.stringify({ ...b, _ts: 0, _f: 0, _u: 0 })

/**
 * Stamps `_ts` on every routine of `next` that is new or differs from its version in `prev` — the
 * edit time mergeStates needs to keep the routine edited last. The store runs it on every change
 * (useStore update), so no screen that edits a plan has to remember to. Mutates and returns `next`.
 */
export function stampRoutines(
  prev: unknown = [],
  next: unknown = [],
  now = Date.now(),
  putBack: (r: JsonMap) => boolean = () => false,
): unknown {
  const before = new Map(
    list(prev)
      .filter((r) => idOf(r) != null)
      .map((r) => [idOf(r), r]),
  )
  for (const r of list(next)) {
    if (!isObject(r) || r.id == null) continue
    const old = before.get(r.id)
    if (!old && putBack(r)) continue
    if (!isObject(old) || (old !== r && !sameRoutine(old, r))) stampEntry(old, r, now)
  }
  return next
}

const sameEntry = (a: JsonMap, b: JsonMap) =>
  JSON.stringify({ ...a, _ts: 0, _f: 0, _u: 0 }) === JSON.stringify({ ...b, _ts: 0, _f: 0, _u: 0 })

/**
 * Stamps `_ts` on every custom exercise of `next` that is new or differs from its version in
 * `prev`, the way stampRoutines does for a plan — the edit time mergeStates needs to keep the
 * version edited last. The store runs it on every change (useStore update). Mutates and returns
 * `next`.
 */
export function stampCustomEx(prev: unknown = [], next: unknown = [], now = Date.now()): unknown {
  const before = new Map(
    list(prev)
      .filter((c) => idOf(c) != null)
      .map((c) => [idOf(c), c]),
  )
  for (const c of list(next)) {
    if (!isObject(c) || c.id == null) continue
    const old = before.get(c.id)
    if (!isObject(old) || (old !== c && !sameEntry(old, c))) stampEntry(old, c, now)
  }
  return next
}

/** stampCustomEx for any list of entries with ids: equipment profiles, gym cards. */
export function stampEntries(prev: unknown = [], next: unknown = [], now = Date.now()): unknown {
  return stampCustomEx(prev, next, now)
}

// What `local` holds that `server` does not: the workouts and weigh-ins a device logged while it
// was signed out, and the custom exercises they use. Sign-in asks about these before the server's
// profile replaces the local copy; zero of each means there is nothing to ask about.
// A weigh-in on a day the server has one too counts when it differs and was entered later — the
// one "Add them" keeps (mergeBodyweight). Counted only on days the server lacked, a weigh-in
// made on the phone on a day the profile already had one was dropped without the question ever
// being asked. Weights are compared in the server's unit.
/** What a sign-in asks about: the device's own entries the server lacks (counts, present when any). */
export interface LocalExtras {
  workouts: number
  bodyweight: number
  customEx: number
  routines?: number
  setup?: number
}
export function localExtras(local?: AppState | null | undefined, server?: AppState | null | undefined): LocalExtras {
  const have = new Set(list(field(server, 'workouts')).map(workoutKey))
  const days = new Map(
    list(field(server, 'bodyweight'))
      .filter(isObject)
      .filter((e) => e.d != null)
      .map((e) => [e.d, e]),
  )
  const ex = new Set(list(field(server, 'customEx')).map(idOf))
  const from = unitOf(local),
    to = unitOf(server)
  const differs = (mine: JsonMap, theirs: JsonMap) =>
    (Number(mine.t) || 0) > (Number(theirs.t) || 0) && Number(convertBodyWeight(mine.w, from, to)) !== Number(theirs.w)
  // Routines, and the rest of what a device sets up (plan days, exercise notes, gym cards,
  // equipment profiles), count too: a guest who only built a plan was never asked, and signing in
  // dropped it. Present only when there are any.
  const ids = (f: string) => new Set(list(field(server, f)).map(idOf))
  const routines = list(field(local, 'routines')).filter(
    (r) => isObject(r) && r.id != null && !ids('routines').has(r.id),
  ).length
  const keysNew = (f: string) => {
    const lm = field(local, f),
      sm = field(server, f)
    return Object.entries(isMap(lm) ? lm : {}).filter(
      ([k, v]) => v != null && !(Array.isArray(v) && !v.length) && !(isMap(sm) && k in sm),
    ).length
  }
  const measured = new Set(list(field(server, 'measurements')).map((e) => field(e, 'd')))
  const localNotes = field(local, 'dayNotes')
  const setup =
    ['gymCards', 'equipProfiles'].reduce(
      (n, f) => n + list(field(local, f)).filter((x) => isObject(x) && x.id != null && !ids(f).has(x.id)).length,
      0,
    ) +
    list(field(local, 'measurements')).filter((e) => isObject(e) && e.d != null && !measured.has(e.d)).length +
    Object.entries(isMap(localNotes) ? localNotes : {}).filter(
      ([k, v]) => readNote(v) && !readNote(field(field(server, 'dayNotes'), k)),
    ).length +
    keysNew('week') +
    keysNew('dayPlan') +
    keysNew('exNotes') +
    keysNew('exAliases') +
    keysNew('exShownName') +
    keysNew('programmes')
  return {
    workouts: list(field(local, 'workouts')).filter((w) => !have.has(workoutKey(w))).length,
    bodyweight: list(field(local, 'bodyweight')).filter((e) => {
      if (!isObject(e) || e.d == null) return false
      const theirs = days.get(e.d)
      return !theirs || differs(e, theirs)
    }).length,
    customEx: list(field(local, 'customEx')).filter((e) => e && !ex.has(field(e, 'id'))).length,

    ...(routines ? { routines } : {}),
    ...(setup ? { setup } : {}),
  }
}
