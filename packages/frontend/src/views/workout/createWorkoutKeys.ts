/** @jsxImportSource @solidjs/web */
// Solid side of useWorkoutKeys (workout-keys.ts): Space or Enter ticks the next set, ← and → switch
// exercise. The listeners go on as the screen mounts and off as it goes; each press reads the
// layout as it is then.
import { onSettled, untrack } from 'solid-js'
import { attachWorkoutKeys, type WorkoutKeysCtx } from './workout-keys.ts'

export type WorkoutKeysInput = Omit<WorkoutKeysCtx, 'listMode'> & { listMode: () => boolean }

export function createWorkoutKeys(input: WorkoutKeysInput): void {
  onSettled(() => attachWorkoutKeys(() => ({ ...input, listMode: untrack(input.listMode) })))
}
