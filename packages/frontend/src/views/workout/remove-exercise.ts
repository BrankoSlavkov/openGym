import { confirmSheet } from '../../components/sheets/ConfirmSheet.tsx'
import { removeExercisePickSheet } from '../../components/sheets/sheets-lazy.ts'
import { removeExerciseWith, type RemoveExerciseInput } from './remove-exercise-core.ts'

export function removeExerciseActions(input: RemoveExerciseInput) {
  return removeExerciseWith(input, { confirmSheet, pickSheet: removeExercisePickSheet })
}
