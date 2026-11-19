// Applying "Ask the Coach" mid-workout (the `adapt` job, api/coach/core/validate.ts validateAdapt).
//
// The Coach answers with up to six changes to the unfinished part of the session running on this
// device; the lifter ticks the ones they want and they are applied here, to `S.active`, in one
// store update, the way the manual controls change a session (swap, add, remove, move, rest).
// One handler per change type and no default case: a type this file does not know does nothing.
//
// Two rules hold for every handler:
//   - A logged set is never touched. Only rows with `done` false change, and an exercise already
//     under way keeps its logged rows when it is swapped (the replacement goes in beside it).
//   - The routine behind the session does not change. These are today's numbers.
//
// A change names its exercise by the index it had when the question was asked, plus its id. By
// the time the answer is read the session may have moved on (a set ticked, an exercise added on
// another device), so each change finds its exercise again first (resolveEntry) and is marked stale
// when it cannot: never applied to whatever now sits at that index.
import { isWarmupRow, isSideSet, syncSideAggregate, hasCompletedWork } from './workout-model.ts'
import { supersetUnits, modeOf, barFloor, liveReramp } from './history.ts'
import { insertionIndexAfterCurrentUnit } from './supersetFlow.ts'
import { buildSessionEntry, plannedConfigOf, builtOutOfProgression } from './session-start.ts'
import { swapActiveExercise } from './active-exercise-swap.ts'
import { dropGrid } from './plates.ts'
import { snapDown } from './warmup-snap.ts'
import { exView, inEntryUnit } from './ex-unit.ts'
import { isAssisted, EXIDX } from './exercises.ts'
import { joinSessionNoProg } from './session-noprog.ts'
import type { ActiveEntry, ActiveSession, AppState, RoutineSlot, SetRow, SetSide } from './domain-types.ts'

/** The change types of the `adapt` job (api/coach/core/validate.ts ADAPT_TYPES). */
export type AdaptType = 'swap' | 'sets' | 'reps' | 'weight' | 'add' | 'skip' | 'move' | 'rest'

/**
 * One change of an `adapt` proposal, as api/coach/core/validate.ts validateAdapt writes it (flat
 * fields; which ones are set depends on the type). `type` stays a string: an unknown one is stale.
 */
export interface AdaptChange {
  id: string
  type: string
  why?: string
  /** The exercise's index when the question was asked, and its id. */
  entry?: number
  exId?: string
  name?: string
  /** swap/add: the exercise to put in. */
  to?: string
  toName?: string
  reps?: number
  weight?: number
  /** sets: how many open sets are left to do; add: how many to add. */
  sets?: number
  before?: number
  sec?: number
  /** weight: percent to change the open sets by. */
  pct?: number
  /** rest: seconds, 0 for no timer. */
  rest?: number
  place?: string
  /** Set by markAdaptStale. */
  stale?: boolean
}

/** An `adapt` proposal (the parts this file reads). */
export interface AdaptProposal {
  id?: string
  kind?: string
  /** The session it was made for. */
  activeId?: string | null
  summary?: string
  focus?: { exId?: string; reason?: string } | null
  changes?: readonly AdaptChange[]
}

/** A profile with a session running. */
export type LiveState = AppState & { active: ActiveSession }

/** One change as the Coach's log keeps it. */
export interface AdaptDecision {
  id: string
  type: string
  why: string
  exId: string | null
  to: string | null
  sets?: number
  before?: number
  reps?: number
  sec?: number
  pct?: number
  rest?: number
  place?: string
  status: 'accepted' | 'rejected'
}

/** The log line an adapt proposal leaves (adaptLogEntry). */
export interface AdaptLogEntry {
  kind: 'adapt'
  at: number
  proposalId: string | undefined
  summary: string
  focus?: { exId?: string; reason?: string }
  dismissed?: true
  decisions: AdaptDecision[]
}

const ADAPT_TYPES: readonly AdaptType[] = ['swap', 'sets', 'reps', 'weight', 'add', 'skip', 'move', 'rest']
const isAdaptType = (t: string): t is AdaptType => (ADAPT_TYPES as readonly string[]).includes(t)

const openWorkIdx = (entry: ActiveEntry | null | undefined): number[] =>
  (entry?.sets || []).map((s, i) => (!isWarmupRow(s) && !hasCompletedWork(s) ? i : -1)).filter((i) => i >= 0)
const hasLogged = (entry: ActiveEntry | null | undefined): boolean => (entry?.sets || []).some((s) => hasCompletedWork(s))
const strip = (row: SetRow | SetSide | null | undefined): SetRow => {
  // `effort` and `video` are fields older builds wrote on a row; they go too.
  const source: SetRow & { effort?: unknown; video?: unknown } = row || {}
  const {
    done: _done,
    rir: _rir,
    rpe: _rpe,
    effort: _effort,
    at: _at,
    drops: _drops,
    clusters: _clusters,
    video: _video,
    weightOrigin: _weightOrigin,
    ...rest
  } = source
  return { ...rest, done: false }
}

/** Whether a proposal was made for the session running now. */
export const adaptFor = (
  S: AppState | null | undefined,
  p: AdaptProposal | null | undefined,
): S is LiveState =>
  !!p && p.kind === 'adapt' && !!S?.active && !S.active.editingWorkoutId && (!p.activeId || p.activeId === S.active.id)

/**
 * The entry a change is about, now: the one at its index when that is still the same exercise,
 * else the only one of that exercise in the session. -1 when neither holds.
 */
export function resolveEntry(
  active: Pick<ActiveSession, 'entries'> | null | undefined,
  c: Pick<AdaptChange, 'entry' | 'exId'> | null | undefined,
): number {
  const list = active?.entries || []
  const at = c?.entry
  if (at === undefined || !Number.isInteger(at)) return -1
  if (list[at]?.id === c?.exId) return at
  const same = list.map((e, i) => (e?.id === c?.exId ? i : -1)).filter((i) => i >= 0)
  return same.length === 1 ? (same[0] ?? -1) : -1
}

/** Each change with `stale` set when it can no longer be applied to the session as it is. */
export function markAdaptStale(
  S: AppState | null | undefined,
  p: AdaptProposal | null | undefined,
): (AdaptChange & { stale: boolean })[] {
  const live = adaptFor(S, p) ? S : null
  const known = (id: string | undefined): boolean => id != null && !!EXIDX[id]
  return (p?.changes || []).map((c) => {
    if (!live || !isAdaptType(c.type)) return { ...c, stale: true }
    if (c.type === 'add') return { ...c, stale: known(c.to) ? false : true }
    const at = resolveEntry(live.active, c)
    if (at < 0) return { ...c, stale: true }
    const entry = live.active.entries[at]
    if (!entry || !openWorkIdx(entry).length) return { ...c, stale: true }
    if (c.type === 'move' && (hasLogged(entry) || entry.sg)) return { ...c, stale: true }
    if (c.type === 'swap' && !known(c.to)) return { ...c, stale: true }
    return { ...c, stale: false }
  })
}

const routineOf = (s: AppState, entry: ActiveEntry | null | undefined) => (entry?.rid ? (s.routines || []).find((r) => r.id === entry.rid) : null) || null

/** A new entry for exercise `id` built the way an exercise added to this session is built. */
function newEntry(s: LiveState, id: string, cfg: Partial<RoutineSlot>, slot: ActiveEntry | null): ActiveEntry {
  const routine = routineOf(s, slot)
  const built = buildSessionEntry(s, id, cfg, routine, slot)
  return joinSessionNoProg(s.active, {
    id,
    ...built,
    ...(slot?.rid ? { rid: slot.rid, addedInSession: true } : {}),
    ...(routine && builtOutOfProgression(slot, routine) ? { noProg: true } : {}),
  })
}

type Handler = (this: void, s: LiveState, entry: ActiveEntry, c: AdaptChange) => void

const HANDLERS: Record<Exclude<AdaptType, 'add'>, Handler> & {
  add: (this: void, s: LiveState, entry: ActiveEntry | null, c: AdaptChange) => void
} = {
  swap(this: void, s, entry, c) {
    const to = c.to ?? ''
    const idx = s.active.entries.indexOf(entry)
    const open = openWorkIdx(entry).length
    const cfg = {
      ...plannedConfigOf(entry),
      id: to,
      sets: Math.max(1, open),
      ...(c.reps ? { reps: c.reps } : {}),
      ...(c.weight !== undefined && c.weight > 0 ? { weight: c.weight } : {}),
    }
    // A slot swapped means the sets you wanted to do of one exercise go to another; the routine
    // slot it stands in for stays the same (swapActiveExercise keeps `rid` and the superset).
    const replacement = newEntry(s, to, cfg, entry)
    if (!hasLogged(entry)) {
      swapActiveExercise(s.active, idx, replacement)
      return
    }
    // Under way: the logged rows stay where they are, the open ones go to the replacement.
    entry.sets = (entry.sets ?? []).filter((row) => hasCompletedWork(row))
    swapActiveExercise(s.active, idx, replacement, { loggedConfirmed: true, groupDisposition: 'detach' })
  },
  sets(this: void, s, entry, c) {
    const open = openWorkIdx(entry)
    const want = Math.max(0, Math.min(10, (c.sets ?? 0) | 0))
    const sets = (entry.sets ??= [])
    if (want < open.length) {
      const drop = new Set(open.slice(want))
      entry.sets = sets.filter((_, i) => !drop.has(i))
      return
    }
    const work = sets.filter((r) => !isWarmupRow(r))
    const last = work[work.length - 1]
    if (!last) return
    for (let n = open.length; n < want; n++)
      sets.push(
        isSideSet(last)
          ? syncSideAggregate({ ...strip(last), sides: { L: strip(last.sides.L), R: strip(last.sides.R) } })
          : strip(last),
      )
  },
  reps(this: void, s, entry, c) {
    const sets = entry.sets ?? []
    for (const i of openWorkIdx(entry)) {
      const row = sets[i]
      if (!row) continue
      if (isSideSet(row)) {
        const half = Math.max(1, Math.round((c.reps ?? NaN) / 2))
        sets[i] = syncSideAggregate({
          ...row,
          sides: { L: { ...row.sides.L, r: half }, R: { ...row.sides.R, r: half } },
        })
      } else if (row.r != null) sets[i] = { ...row, r: c.reps }
    }
  },
  weight(this: void, s, entry, c) {
    const idx = s.active.entries.indexOf(entry)
    const factor = 1 + (c.pct ?? NaN) / 100
    // In the exercise's own unit (lib/ex-unit.js), so the rounding lands on its plates.
    inEntryUnit(s, idx, (e) => {
      // `entry` is in the list, so its index finds it.
      if (!e) return
      const cfg = { ...(e.target || {}), id: e.id }
      const V = exView(s, e.id)
      const grid = dropGrid(V, cfg)
      const floor = barFloor(V, e.id)
      const move = (w: number | undefined): number | undefined =>
        w !== undefined && w > 0 ? Math.max(floor, snapDown(w * factor, grid)) : w
      const sets = e.sets ?? []
      for (const i of openWorkIdx(e)) {
        const row = sets[i]
        if (!row) continue
        sets[i] = isSideSet(row)
          ? syncSideAggregate({
              ...row,
              sides: { L: { ...row.sides.L, w: move(row.sides.L.w) }, R: { ...row.sides.R, w: move(row.sides.R.w) } },
            })
          : { ...row, w: move(row.w) }
      }
      // The open warm-ups follow the new work weight.
      if (modeOf(cfg) === 'reps') e.sets = liveReramp(sets, grid, floor, isAssisted(cfg))
    })
  },
  add(this: void, s, entry, c) {
    const curIdx = s.active.cur
    const anchor = entry || (curIdx !== undefined ? s.active.entries[curIdx] : undefined) || null
    const to = c.to ?? ''
    const cfg: Partial<RoutineSlot> = {
      id: to,
      sets: c.sets || 3,
      ...(c.sec ? { mode: 'time', sec: c.sec } : { reps: c.reps || 10 }),
      ...(c.weight !== undefined && c.weight > 0 ? { weight: c.weight } : {}),
    }
    const built = newEntry(s, to, cfg, anchor)
    const at = entry
      ? insertionIndexAfterCurrentUnit(
          supersetUnits(s.active.entries),
          s.active.entries.indexOf(entry),
          s.active.entries.length,
        )
      : insertionIndexAfterCurrentUnit(supersetUnits(s.active.entries), s.active.cur, s.active.entries.length)
    s.active.entries.splice(at, 0, built)
  },
  skip(this: void, s, entry) {
    entry.sets = (entry.sets ?? []).filter((row) => hasCompletedWork(row))
    if (!entry.sets.length) s.active.entries.splice(s.active.entries.indexOf(entry), 1)
  },
  move(this: void, s, entry, c) {
    const list = s.active.entries
    list.splice(list.indexOf(entry), 1)
    if (c.place === 'last') {
      list.push(entry)
      return
    }
    const curIdx = s.active.cur
    const cur = curIdx !== undefined && list[curIdx] ? curIdx : list.length - 1
    // "Next": straight after the exercise you are on (its whole superset), or first when the one
    // you are on is done.
    list.splice(insertionIndexAfterCurrentUnit(supersetUnits(list), cur, list.length), 0, entry)
  },
  rest(this: void, s, entry, c) {
    const { restSec: _sec, restOff: _off, ...target } = entry.target || {}
    entry.target = c.rest !== undefined && c.rest > 0 ? { ...target, restSec: c.rest } : { ...target, restOff: true }
  },
}

/**
 * Apply the ticked changes of `p` to the running session in the store draft `s`. Returns the
 * ids applied; changes that went stale are skipped and reported back as not applied. All the
 * entries are found before any is changed, so a skip or a move cannot shift a later change onto
 * the wrong exercise. The marker (`s.active.cur`) stays on the exercise you were on.
 */
export function applyAdapt(
  s: AppState,
  p: AdaptProposal | null | undefined,
  acceptedIds: Iterable<string> | null | undefined,
): { applied: string[] } {
  if (!adaptFor(s, p)) return { applied: [] }
  const accepted = new Set<string>(acceptedIds || [])
  const marked = markAdaptStale(s, p)
  const jobs = marked
    .filter((c) => accepted.has(c.id) && !c.stale)
    .map((c) => ({
      c,
      entry:
        c.type === 'add' && (c.entry === undefined || !Number.isInteger(c.entry))
          ? null
          : s.active.entries[c.type === 'add' ? (c.entry ?? -1) : resolveEntry(s.active, c)] || null,
    }))
  const wasIdx = s.active.cur !== undefined && Number.isInteger(s.active.cur) ? s.active.cur : 0
  const was = s.active.entries[wasIdx] || null
  const applied: string[] = []
  for (const { c, entry } of jobs) {
    if (c.type === 'add') HANDLERS.add(s, entry, c)
    else if (isAdaptType(c.type) && entry) HANDLERS[c.type](s, entry, c)
    else continue
    applied.push(c.id)
  }
  // The exercise you were on stays the one you are on. Swapped in place, its replacement sits
  // where it was; skipped, the marker stays at that place, on whatever comes next.
  const at = was ? s.active.entries.indexOf(was) : -1
  s.active.cur = at >= 0 ? at : Math.max(0, Math.min(wasIdx, s.active.entries.length - 1))
  return { applied }
}

/** The log line an applied (or dismissed) workout proposal leaves in the Coach's history. */
export function adaptLogEntry(
  p: AdaptProposal,
  acceptedIds: Iterable<string> | null | undefined,
  { dismissed = false }: { dismissed?: boolean } = {},
): AdaptLogEntry {
  const accepted = new Set<string>(acceptedIds || [])
  return {
    kind: 'adapt',
    at: Date.now(),
    proposalId: p.id,
    summary: String(p.summary || '').slice(0, 600),
    ...(p.focus ? { focus: { exId: p.focus.exId, reason: p.focus.reason } } : {}),
    ...(dismissed ? { dismissed: true } : {}),
    // Each change as it was shown (its numbers too), so the history can show it again.
    decisions: (p.changes || []).map((c): AdaptDecision => ({
      id: c.id,
      type: c.type,
      why: String(c.why || '').slice(0, 300),
      exId: c.exId || null,
      to: c.to || null,
      ...Object.fromEntries(
        (['sets', 'before', 'reps', 'sec', 'pct', 'rest', 'place'] as const).filter((k) => c[k] != null).map((k) => [k, c[k]]),
      ),
      status: accepted.has(c.id) ? 'accepted' : 'rejected',
    })),
  }
}
