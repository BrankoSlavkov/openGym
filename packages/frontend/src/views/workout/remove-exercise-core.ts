// Removing a whole exercise from the running session, for the React workout (remove-exercise.tsx)
// and the Solid one (remove-exercise.solid.ts). The confirmation always asks first; in a superset a
// sheet first asks WHICH exercise of the group to remove. Each side hands in its own two sheets.
import type { ActiveSession } from '../../lib/domain-types.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { removeActiveExercise } from './set-ops.ts'

export interface RemoveExerciseInput {
  A: ActiveSession
  unit: number[]
  cur: number
  focusPointerEpoch: { current: number }
}

export interface RemoveExerciseSheets {
  confirmSheet: (opts: {
    title: string
    message: string
    confirmText: string
    danger: boolean
    onConfirm: () => void
  }) => unknown
  /** Which exercise of the superset: `onPick(idx)` once one is tapped (the sheet closes itself). */
  pickSheet: (A: ActiveSession, unit: number[], onPick: (idx: number) => void) => unknown
}

export function removeExerciseWith(
  { A, unit, cur, focusPointerEpoch }: RemoveExerciseInput,
  sheets: RemoveExerciseSheets,
) {
  const removeExercise = (idx: number) => {
    focusPointerEpoch.current++
    removeActiveExercise(idx)
  }
  const confirmRemoveExercise = (idx: number) => {
    const e = A.entries[idx]
    if (!e) return
    const hasDone = (e.sets || []).some((s) => s.done)
    sheets.confirmSheet({
      title: `Remove ${exerciseNameText(exOr(e.id ?? ''))}?`,
      message: hasDone
        ? 'The sets you logged for this exercise in this session will be lost.'
        : 'This removes the exercise from your current session.',
      confirmText: 'Remove',
      danger: true,
      onConfirm: () => removeExercise(idx),
    })
  }
  const removeExerciseSheet = () => {
    if (unit.length > 1) sheets.pickSheet(A, unit, confirmRemoveExercise)
    else confirmRemoveExercise(cur)
  }
  return { confirmRemoveExercise, removeExerciseSheet }
}
