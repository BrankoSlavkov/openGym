// Removing a whole exercise from the running session, for the Solid workout (remove-exercise.tsx is
// the React one; the flow is remove-exercise-core.ts): the Solid confirm, and the superset's pick
// sheet from the lazy chunk.
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { removeExercisePickSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { removeExerciseWith, type RemoveExerciseInput } from './remove-exercise-core.ts'

export function removeExerciseActions(input: RemoveExerciseInput) {
  return removeExerciseWith(input, { confirmSheet, pickSheet: removeExercisePickSheet })
}
