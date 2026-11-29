// The Muscles card's Sets view without a framework (migration-plan.md, D5b): the window it counts,
// and one row per muscle with its range and plan. create-muscle-sets.solid.ts keeps each in a memo.
import { workoutDay } from '../../lib/history.ts'
import { fmtNum, isoOf, todayISO, weekKey, weekStartOf } from '../../lib/format.ts'
import { isHardSet } from '../../lib/effort.ts'
import { TARGET_MUSCLES, targetOf, statusOf } from '../../lib/muscle-targets.ts'
import { muscleBalanceWindow, MUSCLES, MUSCLE_NAME } from '../../lib/muscles.ts'
import type { AppState, Workout } from '../../lib/domain-types.ts'
import { SET_STATUS, round1 } from './muscles.ts'
import type { MuscleRow } from './muscles.ts'

type Load = Readonly<Record<string, number>>

export const PERIODS = [
  { value: 7, label: 'Week' },
  { value: 30, label: '30d' },
  { value: 90, label: '90d' },
  { value: 0, label: 'All' },
]

/** The week `offset` weeks from this one, as its key. */
export function weekAt(S: AppState, offset: number) {
  const day = new Date(weekKey(todayISO(), weekStartOf(S)) + 'T12:00:00')
  day.setDate(day.getDate() + offset * 7)
  return isoOf(day)
}

/** The workouts counted: one week's (`win` 7), or those of the last `win` days (0 for all). */
export function workoutsIn(S: AppState, win: number, week: string, now: number): readonly Workout[] {
  const ws = weekStartOf(S)
  const workouts = S.workouts ?? []
  if (win !== 7) return muscleBalanceWindow(workouts, win, now, todayISO(), ws)
  return workouts.filter((workout) => {
    const day = workoutDay(workout)
    return !!day && weekKey(day, ws) === week
  })
}

// Counting only the sets taken near failure turns the bars from "where did the volume go" into
// "where did the stimulus go". Offered only when the window holds ratings at all, since with
// none the hard view would just be empty and read as "you trained nothing".
export const hasHardSets = (list: readonly Workout[]) =>
  list.some((w) => (w.entries || []).some((e) => (e.sets || []).some((s) => s.done && isHardSet(s))))

/** One muscle's row. `plan` is null when no plan is ticked on the bars. */
export const muscleRow = (S: AppState, m: string, sets: number, plan: number | null): MuscleRow => ({
  m,
  v: round1(sets),
  range: targetOf(S, m),
  plan: plan == null ? null : round1(plan),
})

// The ten main muscles (they have a target range), most sets first, and any other muscle that got
// or is planned sets after them.
export function muscleRows(rowOf: (m: string) => MuscleRow): MuscleRow[] {
  const byLoad = (a: MuscleRow, b: MuscleRow) =>
    b.v - a.v || (b.plan || 0) - (a.plan || 0) || MUSCLES.indexOf(a.m) - MUSCLES.indexOf(b.m)
  const main = TARGET_MUSCLES.map(rowOf).sort(byLoad)
  const extra = MUSCLES.filter((m) => !TARGET_MUSCLES.includes(m))
    .map(rowOf)
    .filter((r) => r.v > 0 || (r.plan ?? 0) > 0)
    .sort(byLoad)
  return [...main, ...extra]
}

/** One scale for every row, so a longer bar is more sets wherever it sits. */
export const rowScale = (rows: readonly MuscleRow[]) =>
  Math.max(1, ...rows.map((r) => Math.max(r.v, r.plan || 0, r.range ? r.range[1] : 0))) * 1.08

/** The muscles not trained in the window and not on a row: each shows up once. */
export function missedMuscles(done: Load, rows: readonly MuscleRow[]) {
  const onRows = new Set(rows.map((r) => r.m))
  return MUSCLES.filter((m) => !((done[m] ?? 0) > 0) && !onRows.has(m))
}

export const rowStatus = (r: MuscleRow) => (r.range ? statusOf(r.v, r.range) : null)

/** The whole row in words. */
export function rowLabel(r: MuscleRow) {
  const status = rowStatus(r)
  const label = [`${MUSCLE_NAME[r.m]}: ${fmtNum(r.v)} sets`]
  if (r.range && status) label.push(`Target range ${r.range[0]}–${r.range[1]}`, SET_STATUS[status]())
  if (r.plan != null) label.push(`Planned ${fmtNum(r.plan)} sets`)
  return label.join(', ')
}
