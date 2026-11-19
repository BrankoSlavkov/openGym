// The finish summary's "last time / next time" (#324): one line per lift, today against the
// previous session of the same exercise, and what the next session will open at. "Next" has no
// rule of its own: it is buildPlannedEntry, the same call Start makes, run on the state right
// after this workout was saved, so the summary cannot promise a number the next session won't.
import { isWarmupRow, isFailureSet } from './workout-model.ts'
import { buildPlannedEntry } from './session-start.ts'
import { workoutAt, modeOf } from './history.ts'
import { setBandsOf } from './bands.ts'
import type { AppState, EntryTarget, ExerciseId, SetRow, Workout, WorkoutEntry } from './domain-types.ts'

/** A done work set as the finish summary shows it. */
export interface CompareSet {
  w: number
  r: number
  f?: true
  bands?: string[]
}
/** A done hold as the finish summary shows it. */
export interface CompareHold {
  sec: number
  w: number
  side?: 'L' | 'R'
  f?: true
}
export type NextKind = 'up' | 'down' | 'hold' | 'deload' | 'shorter'
/** One exercise of the finish summary: today, last time, the trend and what comes next. */
export interface CompareRow {
  id: ExerciseId
  today: CompareSet[]
  last: CompareSet[] | null
  trend: number | null
  next: { w: number | null; r: number | null; sets: number | null; kind: NextKind; bands?: string[] } | null
  holds?: CompareHold[]
  lastHolds?: CompareHold[] | null
  nextHold?: { sec: number; w: number | null; kind: NextKind; side?: true } | null
}

const workSets = (entry: WorkoutEntry | null | undefined): CompareSet[] =>
  (Array.isArray(entry?.sets) ? entry.sets : [])
    .filter((s) => s && s.done && !isWarmupRow(s) && Number(s.r) > 0)
    // `f`: taken to failure, so the summary can mark it; written only when true.
    // `bands`: the colours of a band set, so "Today" says "12 × Red" as History does (QA 1.4.5).
    .map((s): CompareSet => ({
      w: Number(s.w) || 0,
      r: Math.round(Number(s.r)),
      ...(isFailureSet(s) ? { f: true } : {}),
      ...(setBandsOf(s).length ? { bands: setBandsOf(s) } : {}),
    }))

// The timed holds of an entry (a plank, a dead hang): done, not a warm-up, a time and no reps.
// `side`: a per-side hold is one row per side (buildWorkSets), so the summary can say which.
const holdSets = (entry: WorkoutEntry | null | undefined): CompareHold[] =>
  (Array.isArray(entry?.sets) ? entry.sets : [])
    .filter((s) => s && s.done && !isWarmupRow(s) && Number(s.sec) > 0 && !(Number(s.r) > 0))
    .map((s): CompareHold => ({
      sec: Math.round(Number(s.sec)),
      w: Number(s.w) || 0,
      ...(s.side === 'L' || s.side === 'R' ? { side: s.side } : {}),
      ...(isFailureSet(s) ? { f: true } : {}),
    }))

const secs = (sets: readonly CompareHold[]): number => sets.reduce((n, s) => n + s.sec, 0)
/** -1, 0 or 1 for holds: by the heaviest added weight first, then by the time held in total. */
export function holdTrendOf(today: readonly CompareHold[], last: readonly CompareHold[] | null | undefined): number | null {
  if (!last?.length) return null
  const dw = top(today) - top(last)
  if (Math.abs(dw) > 1e-9) return dw > 0 ? 1 : -1
  const ds = secs(today) - secs(last)
  return ds ? Math.sign(ds) : 0
}

const top = (sets: readonly { w: number }[]): number => sets.reduce((m, s) => Math.max(m, s.w), 0)
const reps = (sets: readonly CompareSet[]): number => sets.reduce((n, s) => n + s.r, 0)

/** -1, 0 or 1: today against last time, by the heaviest set first, then by total reps. */
export function trendOf(today: readonly CompareSet[], last: readonly CompareSet[] | null | undefined): number | null {
  if (!last?.length) return null
  const dw = top(today) - top(last)
  if (Math.abs(dw) > 1e-9) return dw > 0 ? 1 : -1
  const dr = reps(today) - reps(last)
  return dr ? Math.sign(dr) : 0
}

/**
 * Rows for the summary of `w`, read from `st` (which already holds `w`). Cardio is left out (it
 * has its own block, finishCardio).
 * A timed hold is a row like a lift: `holds` today, `lastHolds`, and `nextHold` { sec, w, kind,
 * side } where the routine's progression has one. An exercise that was done both ways in one
 * session (reps, then switched to time) carries both `today` and `holds` in its one row.
 */
export function finishCompare(
  st: AppState,
  w: (Workout & { noProg?: boolean }) | null | undefined,
): CompareRow[] {
  const workouts = (st?.workouts || []).filter((x) => x && x !== w && x.id !== w?.id && workoutAt(x) < workoutAt(w))
  const rows: CompareRow[] = []
  const seen = new Set<ExerciseId>()
  for (const entry of w?.entries || []) {
    if (!entry?.id || seen.has(entry.id)) continue
    const mode = modeOf(entry.target || entry)
    if (mode !== 'reps' && mode !== 'time') continue
    const today = workSets(entry)
    const holds = holdSets(entry)
    if (!today.length && !holds.length) continue
    seen.add(entry.id)
    let last: CompareSet[] | null = null,
      lastHolds: CompareHold[] | null = null
    for (let i = workouts.length - 1; i >= 0 && ((today.length && !last) || (holds.length && !lastHolds)); i--) {
      const prev = (workouts[i]?.entries || []).find((e) => e?.id === entry.id)
      if (!prev) continue
      if (today.length && !last) {
        const sets = workSets(prev)
        if (sets.length) last = sets
      }
      if (holds.length && !lastHolds) {
        const sets = holdSets(prev)
        if (sets.length) lastHolds = sets
      }
    }
    let next: CompareRow['next'] = null,
      nextHold: CompareRow['nextHold'] = null
    const routine = entry.rid ? (st.routines || []).find((r) => r.id === entry.rid) : null
    const cfg =
      routine && !routine.excludeFromProgression && !entry.noProg && !w?.noProg
        ? (routine.ex || []).find((c) => c?.id === entry.id)
        : null
    if (routine && cfg && modeOf(cfg) === 'time') {
      // What Start will put in the first hold's row, and whether the plan moved it.
      try {
        const built = buildPlannedEntry(st, cfg, routine)
        const first = (Array.isArray(built.sets) ? built.sets : []).find((s) => s && !isWarmupRow(s))
        const sec = Math.round(Number(first?.sec ?? built.target?.sec)) || 0
        if (sec > 0 && holds.length) {
          const was = Math.round(Number(entry.target?.sec)) || holds.reduce((m, s) => Math.max(m, s.sec), 0)
          const nw = Number(first?.w ?? built.target?.weight) || 0
          const kind: NextKind =
            built.plan?.kind === 'deload'
              ? 'deload'
              : nw > top(holds) + 1e-9
                ? 'up'
                : nw < top(holds) - 1e-9
                  ? 'down'
                  : sec > was
                    ? 'up'
                    : sec < was
                      ? 'shorter'
                      : 'hold'
          nextHold = { sec, w: nw > 0 ? nw : null, kind, ...(first?.side ? { side: true } : {}) }
        }
      } catch {
        /* a routine the builder cannot read keeps its row without a "next" */
      }
    } else if (routine && cfg && today.length) {
      try {
        const built = buildPlannedEntry(st, cfg, routine)
        let nw: number | null | undefined = built.target?.weight,
          nr: number | null | undefined = built.target?.reps
        // No progression (switched off, or pyramid sets, which never progress): the target's
        // weight says nothing (a pyramid keeps it at 0, its weights are per set), so the next
        // session is read off the rows Start will build, by their heaviest set, the same
        // reference set the trend uses. Nothing to open at (no weight anywhere) says nothing,
        // rather than "0 kg, lighter" for every lift (beta 11-04).
        if (built.plan?.kind === 'off') {
          const rows = (Array.isArray(built.sets) ? built.sets : []).filter((s) => s && !isWarmupRow(s))
          const ref = rows.reduce<SetRow | null>((m, s) => (!m || (Number(s.w) || 0) > (Number(m.w) || 0) ? s : m), null)
          const rw = Number(ref?.w) || 0,
            rr = Math.round(Number(ref?.r)) || 0
          nw = rw > 0 ? rw : null
          nr = rr > 0 ? rr : null
          if (nw == null && top(today) > 0) nr = null
        }
        // Nothing on the bar today and nothing next time (a dip, a band curl): no "0 kg" either,
        // the way the Today line leaves it out (night QA 146).
        if (nw === 0 && top(today) === 0) nw = null
        // A band lift says which bands it opens with; going to a heavier one is the step up.
        const firstWork = (Array.isArray(built.sets) ? built.sets : []).find((s) => s && !isWarmupRow(s))
        const nb = firstWork ? setBandsOf(firstWork) : []
        const todayBands =
          (entry.sets || [])
            .filter((s) => s && s.done && !isWarmupRow(s))
            .map((s) => setBandsOf(s))
            .filter((b) => b.length)
            .at(-1) || []
        const bandUp = nb.length > 0 && todayBands.length > 0 && nb.join('+') !== todayBands.join('+')
        if (nw != null || nr != null) {
          const topR = today.reduce((m, s) => Math.max(m, s.r), 0)
          const kind: NextKind =
            built.plan?.kind === 'deload'
              ? 'deload'
              : bandUp
                ? 'up'
                : nw != null && nw > top(today) + 1e-9
                  ? 'up'
                  : nw != null && nw < top(today) - 1e-9
                    ? 'down'
                    : nw == null && nr != null && nr > topR
                      ? 'up'
                      : nw == null && nr != null && nr < topR
                        ? 'down'
                        : 'hold'
          next = {
            w: nw ?? null,
            r: nr ?? null,
            sets: built.target?.sets ?? null,
            kind,
            ...(nb.length ? { bands: nb } : {}),
          }
        }
      } catch {
        /* a routine the builder cannot read keeps its row without a "next" */
      }
    }
    // Lifted and held in one session: the lift decides the arrow where it has a last time.
    const trend = today.length && (last || !holds.length) ? trendOf(today, last) : holdTrendOf(holds, lastHolds)
    rows.push({ id: entry.id, today, last, trend, next, ...(holds.length ? { holds, lastHolds, nextHold } : {}) })
  }
  return rows
}

/**
 * The cardio of `w` for the finish summary, which the rows above leave out: one row per cardio
 * exercise with the sets that were done, warm-ups included (a walk to warm up is still a walk).
 * The summary prints them with setLabel, so a treadmill's speed and incline read as logged.
 */
export function finishCardio(
  w: Pick<Workout, 'entries'> | null | undefined,
): { id: ExerciseId; target: EntryTarget | null | undefined; sets: SetRow[] }[] {
  const rows: { id: ExerciseId; target: EntryTarget | null | undefined; sets: SetRow[] }[] = []
  for (const entry of w?.entries || []) {
    if (!entry?.id || modeOf({ ...(entry.target || {}), id: entry.id }) !== 'cardio') continue
    const sets = (Array.isArray(entry.sets) ? entry.sets : []).filter(
      (s) => s && s.done && (Number(s.min) > 0 || Number(s.speed) > 0),
    )
    if (sets.length) rows.push({ id: entry.id, target: entry.target, sets })
  }
  return rows
}
