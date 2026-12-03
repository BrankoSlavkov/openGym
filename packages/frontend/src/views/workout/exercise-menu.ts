import {
  menuSheet,
  exerciseDetailSheet,
  exerciseNoteSheet,
  barWeightSheet,
  exerciseHistorySheet,
} from '../../sheets.tsx'
import { exerciseMenuOptions } from './exercise-menu-core.ts'
import type { BlockCtx } from './block-ctx.ts'

// The exercise's ⋯ menu in the React menu sheet; what it holds is exercise-menu-core.ts.
export function openExerciseMenu(ctx: BlockCtx) {
  return menuSheet(
    exerciseMenuOptions(ctx, { exerciseDetailSheet, exerciseNoteSheet, barWeightSheet, exerciseHistorySheet }),
  )
}
