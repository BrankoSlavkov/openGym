// The Muscles card's levels and rows (moved out of views/Stats.tsx).
import { EXIDX } from '../../lib/exercises.ts'
import { workoutAt } from '../../lib/history.ts'
import { musclesOf } from '../../lib/muscles.ts'
import { STRENGTH_FLOOR } from '../../lib/recovery.ts'
import { fatigueStateOf } from '../../lib/recovery-view.ts'
import { isWarmupRow } from '../../lib/workout-model.ts'
import type { MuscleTargetRange, Workout, WorkoutEntry } from '../../lib/domain-types.ts'
import type { MuscleSource } from '../../lib/muscles.ts'
import type { TargetStatus } from '../../lib/muscle-targets.ts'

// An old entry may carry its exercise inline (`entry.exercise`); read it only as muscle facts.
const inlineExercise = (entry: WorkoutEntry): MuscleSource | null =>
  'exercise' in entry && entry.exercise && typeof entry.exercise === 'object' ? entry.exercise : null

/** One muscle's bar on the Muscles card: its sets (a week, or the weekly average), range and plan tick. */
export interface MuscleRow {
  m: string
  v: number
  range: MuscleTargetRange | null
  plan: number | null
}

// Which muscles the training in a window actually hit — and, the point of the card,
// which ones it keeps missing. Shading is relative within the window (lib/muscles.js).
export function latestMuscleTraining(workouts: readonly Workout[] | null | undefined) {
  const latest: Record<string, number> = {}
  for (const workout of workouts || []) {
    const timestamp = workoutAt(workout)
    if (!Number.isFinite(timestamp)) continue
    for (const entry of workout.entries || []) {
      if (!(entry.sets || []).some((set) => set?.done === true && !isWarmupRow(set))) continue
      const exercise = (entry.id && EXIDX[entry.id]) || inlineExercise(entry) || entry
      for (const slug of Object.keys(musclesOf(exercise))) {
        const seen = latest[slug]
        if (seen == null || timestamp > seen) latest[slug] = timestamp
      }
    }
  }
  return latest
}

export const FATIGUE_LEVELS = [
  { at: 0, level: 0 },
  { at: 0.15, level: 1 },
  { at: 0.25, level: 2 },
  { at: 0.4, level: 3 },
  { at: 0.55, level: 4, exclusive: true },
]

export const STRENGTH_LEVELS = [
  { at: STRENGTH_FLOOR, level: 0 },
  { at: 0.625, level: 1 },
  { at: 0.75, level: 2 },
  { at: 0.875, level: 3 },
  { at: 1, level: 4 },
]

/**
 * Return the whole weeks since a completed muscle-training timestamp.
 *
 * @param {number} now Current render-time timestamp in milliseconds.
 * @param {number} lastTrained Timestamp of the latest completed training event.
 * @returns {number} Non-negative whole weeks, including zero for ages under seven days.
 */
export function weeksSinceTraining(now: number, lastTrained: number) {
  return Math.max(0, Math.floor((now - lastTrained) / 86400000 / 7))
}

export function fatigueLabel(value: number) {
  const state = fatigueStateOf(value)
  return state === 'ready' ? 'Ready' : state === 'recovering' ? 'Recovering' : 'Fatigued'
}

// The weeks a window spans, so a 30-day, 90-day or all-time window reads as sets a week and can sit
// against the same weekly target range as this week does. All time runs from the first workout.
export function weeksIn(win: number, workouts: readonly Workout[] | null | undefined, now: number) {
  if (win) return win / 7
  const first = Math.min(...(workouts || []).map(workoutAt).filter(Number.isFinite))
  return Number.isFinite(first) ? Math.max(1, (now - first) / (7 * 86400000)) : 1
}
export const round1 = (n: unknown) => Math.round((Number(n) || 0) * 10) / 10
export const MUSCLE_ROWS = 5
export const SET_STATUS: Record<TargetStatus, () => string> = {
  below: () => 'room for more',
  in: () => 'in range',
  above: () => 'above range',
}
