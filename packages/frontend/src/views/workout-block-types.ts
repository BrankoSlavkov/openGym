// The callbacks the workout screen (Workout.tsx blockProps) hands each exercise, shared by the
// Cards and List layouts (ExerciseBlock) and Focus (FocusView.solid.tsx).
import type { ActiveEntry, SetRow } from '../lib/domain-types.ts'

/** The fields of a set row that hold a number: what a set's steppers and cells write. */
export type SetNumField = {
  [K in keyof SetRow]-?: NonNullable<SetRow[K]> extends number ? K : never
}[keyof SetRow]

/** A limb of a per-side row. */
export type Side = 'L' | 'R'

/** Focus is told once a tick lands whether the exercise (or superset round) is done. */
export type FocusProgress = (info: { unitDone: boolean }) => void

/** An entry of the session in progress with its id and rows, as the workout screen reads it. */
export type LiveEntry = ActiveEntry & { id: string; sets: SetRow[] }

/** The callbacks for the exercise at one index (Workout.tsx blockProps). */
export interface BlockCallbacks {
  editing: boolean
  busy: boolean
  onSwap: () => void
  onSwapBackup: (id: string) => void
  onMoveUp: () => void
  onMoveDown: () => void
  canMoveUp: boolean
  canMoveDown: boolean
  onRemoveExercise: () => void
  onToggle: (i: number, onFocusProgress?: FocusProgress) => void
  onToggleSide: (i: number, side: Side, onFocusProgress?: FocusProgress) => void
  onField: (i: number, field: SetNumField, value: number | null | undefined) => void
  onMutateSet: (i: number, fn: (row: SetRow) => SetRow) => void
  onAddSet: () => void
  onRemoveSet: () => void
  onAddWarmup: () => void
  onKeepWarmups: (() => void) | null
  onAskCoach: (() => void) | null
  onRemoveSetAt: (i: number) => void
  onCopySetAt: (i: number) => void
  onStartTimed: (i: number, onFocusProgress?: FocusProgress) => void
  onProgressionSettings: (() => void) | null
  onRest: (() => void) | null
  onNoProg: ((on: boolean) => void) | null
  /** "Update the routine" from this exercise's warm-ups, rest and note, when there is something to copy. */
  routineUpdate: { sub: string; run: () => void } | null
}

/** Whether a session entry has the id and rows every live entry is built with (session-start.ts). */
export const isLiveEntry = (e: ActiveEntry | null | undefined): e is LiveEntry =>
  !!e && typeof e.id === 'string' && Array.isArray(e.sets)
