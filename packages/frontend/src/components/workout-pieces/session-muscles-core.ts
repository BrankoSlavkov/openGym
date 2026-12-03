// What the running session hits (#670), the rules both the React (SessionMuscles.tsx) and Solid
// (SessionMuscles.solid.tsx, SessionMusclesSheet.solid.tsx) map and sheet follow (migration-plan.md, E1).
// The header redraws on every keystroke in a set row, so the load is worked out again only when the
// exercises or their ticks change (tickKey), not when a weight is typed.
import { fmtNum } from '../../lib/format.ts'
import { isWarmupRow } from '../../lib/workout-model.ts'
import { MUSCLES, type MuscleEntry, type MuscleLoad } from '../../lib/muscles.ts'

export type SessionEntries = readonly MuscleEntry[] | null | undefined

/** One string per exercise and its ticks: the load changes only when this does. */
export const tickKey = (entries: SessionEntries) =>
  (entries || [])
    .map((e) => e.id + ':' + (e.sets || []).map((s) => (isWarmupRow(s) ? 'w' : s.done ? '1' : '0')).join(''))
    .join('|')

/** Whether any muscle has something planned. */
export const hasLoad = (load: MuscleLoad) => MUSCLES.some((m) => (load[m] || 0) > 0)

// A secondary muscle counts as part of a set (bench is 0.4 of a set for the shoulders), which is
// right for the bar but reads odd as "1/11.2". The numbers say whole sets; a little that would
// round to nothing says "<1", so a muscle on the list never reads as 0 planned.
export const wholeSets = (v: number) => (v > 0 && v < 0.5 ? '<1' : fmtNum(Math.round(v)))

/** Rows shown before Show more. */
export const SESSION_ROWS = 6

/** The muscles with something planned, the most done first, then the most planned, then body order. */
export const sessionMuscles = ({ done, planned }: { done: MuscleLoad; planned: MuscleLoad }) =>
  MUSCLES.filter((m) => (planned[m] || 0) > 0).sort(
    (a, b) =>
      (done[b] || 0) - (done[a] || 0) ||
      (planned[b] ?? 0) - (planned[a] ?? 0) ||
      MUSCLES.indexOf(a) - MUSCLES.indexOf(b),
  )

/** One row's bar width and its numbers, spoken and shown. */
export const sessionRow = (d: number, p: number) => ({
  width: Math.round(Math.min(d / p, 1) * 100) + '%',
  text: `${wholeSets(d)}/${wholeSets(p)}`,
  label: `Completed ${wholeSets(d)} sets · Planned ${wholeSets(p)} sets`,
})
