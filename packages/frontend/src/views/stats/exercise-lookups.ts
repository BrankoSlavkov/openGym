// How Stats reads an exercise's history: its metric per workout, its name, its current figure
// (moved out of views/Stats.tsx, where these were closures over the profile).
import { EXIDX, betterWeight } from '../../lib/exercises.ts'
import { metricEntriesForExercise, bestWeightForEntry, completedRepsOf } from '../../lib/history.ts'
import { speedUnitOf, speedLabel, toSpeed } from '../../lib/speed.ts'
import { exerciseNameFor } from '../../lib/exercise-name.ts'
import { currentDbLoad, workoutAs } from '../../lib/dumbbells.ts'
import { exUnitOf, shownWeight } from '../../lib/ex-unit.ts'
import { fieldOf, textOf } from './shared.ts'
import type { Workout } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'

export function exerciseLookups(S: ProfileState) {
  const workouts = S.workouts
  // Dumbbell weights are read in each exercise's current meaning (lib/dumbbells.js), so the
  // chart and its best compare like with like across a switch between per bell and total.
  const meantIn: Record<string, ReturnType<typeof currentDbLoad>> = {}
  const metricDataOf = (workout: Workout, id: string) => {
    const entries = metricEntriesForExercise(workoutAs(workout, id, (meantIn[id] ??= currentDbLoad(S, id))), id)
    const mode = entries.at(-1)?.mode || null
    const sameMode = entries.filter((item) => item.mode === mode)
    const best =
      mode === 'reps'
        ? sameMode.reduce((value, item) => {
            const candidate = bestWeightForEntry(item.entry)
            if (!(candidate > 0)) return value
            return value > 0 ? betterWeight(id, value, candidate) : candidate
          }, 0)
        : 0
    return { mode, entries: sameMode, rows: sameMode.flatMap((item) => item.rows), best }
  }
  const entryOf = (id: string) => workouts.flatMap((w) => w.entries || []).find((e) => e.id === id)
  const listOf = (value: unknown): unknown[] =>
    Array.isArray(value) ? value : value == null || value === '' ? [] : [value]
  const firstAvailable = (...values: unknown[]) => {
    for (const value of values) {
      const list = listOf(value)
      if (list.length) return list
    }
    return []
  }
  const nameOf = (id: string) => {
    const known = EXIDX[id]
    if (known) return exerciseNameFor(known)
    const entry = entryOf(id)
    return entry?.muscleSnapshot?.n || entry?.n || id
  }
  const matcherOf = (id: string) => {
    const known = EXIDX[id]
    if (known) return known
    const entry = entryOf(id)
    const snapshot = entry?.muscleSnapshot || {}
    // Older entries and snapshots carry muscle facts under other names; read them as found.
    const primaries = firstAvailable(snapshot.primaries, fieldOf(entry, 'primaries'))
    const secondaries = firstAvailable(
      snapshot.sm,
      snapshot.secondaries,
      fieldOf(snapshot, 'muscleGroups'),
      fieldOf(entry, 'sm'),
      fieldOf(entry, 'secondaries'),
      fieldOf(entry, 'muscleGroups'),
    )
    return {
      n: snapshot.n || entry?.n || id,
      bp: textOf(snapshot.bp || fieldOf(entry, 'bp')),
      tg: textOf(primaries[0] || snapshot.tg || fieldOf(entry, 'tg')),
      sm: secondaries.map(String),
      eq: textOf(fieldOf(snapshot, 'eq') || fieldOf(entry, 'eq')),
      desc: textOf(fieldOf(snapshot, 'desc') || fieldOf(entry, 'desc')),
    }
  }
  // Cardio is charted and ranked in the profile's speed unit; the sets keep km/h (lib/speed.js).
  const speedUnit = speedUnitOf(S)
  const currentOf = (id: string): { mx: number; unit: string; shown?: number } => {
    for (let i = workouts.length - 1; i >= 0; i--) {
      const w = workouts[i]
      if (!w) continue
      const data = metricDataOf(w, id)
      if (!data.mode) continue
      const mode = data.mode
      const rows = data.rows
      const mx =
        mode === 'reps'
          ? data.best
          : Math.max(
              0,
              ...rows.map((s) =>
                mode === 'cardio'
                  ? toSpeed(s.speed || 0, speedUnit)
                  : mode === 'time'
                    ? s.sec || 0
                    : mode === 'distance'
                      ? s.m || 0
                      : s.w || 0,
              ),
            )
      if (mx > 0)
        return mode === 'cardio' || mode === 'time' || mode === 'distance'
          ? { mx, unit: mode === 'cardio' ? speedLabel(speedUnit) : mode === 'distance' ? 'm' : 's' }
          : // Sorted by the stored weight, labelled in the exercise's own unit (#657).
            { mx, shown: shownWeight(S, id, mx), unit: exUnitOf(S, id) }
      // Unloaded reps work still has a current figure — its rep count. Without this the whole
      // picker label went blank and the exercise sorted to the bottom as if it had no history.
      if (mode === 'reps') {
        const reps = Math.max(0, ...rows.map(completedRepsOf))
        if (reps > 0) return { mx: reps, unit: 'reps' }
      }
    }
    return { mx: 0, unit: S.unit }
  }
  return { metricDataOf, nameOf, matcherOf, currentOf, speedUnit }
}
