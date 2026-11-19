// How long each exercise of a workout took, from the times its sets were ticked (`at`, stamped
// for the session's end, lib/finish-workout.js). The time up to each tick goes to that set's
// exercise: from the workout's start to the first tick, then from tick to tick, whatever exercise
// came before. So the rest before a set and the setup count, a superset's exercises share its
// time as they were done, and the exercises add up to the workout up to its last set.
// A timed row (a hold, cardio) counts at least its own length, as it may have been ticked when it
// began. A pause longer than the forgotten-session gap is a break, not the next exercise's; a tick
// before the start or long past the end (the log caught up later, a workout logged into the past)
// is left out. A workout with no tick times (imported, or logged before they were kept) has none.
import { FORGOTTEN_GAP_MS } from './finish-workout.ts'
import { hasCompletedWork, isSideSet } from './workout-model.ts'
import type { ExerciseId, SetRow, Workout } from './domain-types.ts'

/** One exercise's time across sessions (exerciseTimeRows). */
export interface ExerciseTimeRow {
  id: ExerciseId | undefined
  sessions: number
  total: number
  avg: number
}

// A ticked row's own length, as sessionEnd reads it.
function rowLengthMs(set: SetRow): number {
  const n = (v: unknown) => (Number(v) > 0 ? Number(v) : 0)
  if (isSideSet(set)) return (n(set.sides.L?.sec) + n(set.sides.R?.sec)) * 1000
  return n(set.min) * 60000 + n(set.sec) * 1000
}

/** Each entry's time in ms, by its index (`undefined` for an entry with none); [] when none has. */
export function entryTimes(w: Workout | null | undefined, gap: number = FORGOTTEN_GAP_MS): (number | undefined)[] {
  const start = Number(w?.start)
  if (!w || !Number.isFinite(start) || !Array.isArray(w.entries)) return []
  const end = Number(w.end)
  const last = Number.isFinite(end) ? end + gap : Infinity
  const ticks: { idx: number; at: number; len: number }[] = []
  w.entries.forEach((e, idx) =>
    (e?.sets || []).forEach((s) => {
      const at = s.at
      if (hasCompletedWork(s) && at != null && Number.isFinite(at) && at >= start && at <= last)
        ticks.push({ idx, at, len: rowLengthMs(s) })
    }),
  )
  ticks.sort((a, b) => a.at - b.at)
  const out: (number | undefined)[] = []
  let prev = start
  for (const { idx, at, len } of ticks) {
    let step
    if (at - len - prev > gap) {
      step = len
      prev = Math.max(at, prev + len)
    } else {
      const reach = Math.max(at, prev + len)
      step = reach - prev
      prev = reach
    }
    out[idx] = (out[idx] || 0) + step
  }
  return out
}

/**
 * Each exercise's time over the workouts started at or after `since` (ms, 0 for all), one
 * session per workout (an exercise done twice in one workout counts once, its times added):
 * `[{ id, sessions, total, avg }]`, the longest average first.
 */
export function exerciseTimeRows(workouts: readonly Workout[] | null | undefined, since: number = 0): ExerciseTimeRow[] {
  const by = new Map<ExerciseId | undefined, Omit<ExerciseTimeRow, 'avg'>>()
  for (const w of workouts || []) {
    if (since && !(Number(w?.start) >= since)) continue
    const times = entryTimes(w)
    const seen = new Set<ExerciseId | undefined>()
    times.forEach((ms, i) => {
      if (ms == null || !(ms > 0)) return
      const id = w.entries?.[i]?.id
      let row = by.get(id)
      if (!row) by.set(id, (row = { id, sessions: 0, total: 0 }))
      if (!seen.has(id)) {
        seen.add(id)
        row.sessions++
      }
      row.total += ms
    })
  }
  return [...by.values()]
    .map((r) => ({ ...r, avg: r.total / r.sessions }))
    .sort((a, b) => b.avg - a.avg || String(a.id).localeCompare(String(b.id)))
}
