// The words of the workout's chip row (WorkoutChips.tsx, WorkoutChips.solid.tsx; migration-plan.md, E1):
// what each chip is called, so the React and Solid rows say the same.
import type { WorkoutEntry } from '../../lib/domain-types.ts'
import type { ExerciseChip } from '../../lib/exercise-chips.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameText } from '../../lib/format.ts'

const STATE_WORD = { done: 'Finished', partial: 'Started', todo: 'Not started yet' }

/** The chip's exercise names, a superset's joined with " + ". */
export const chipNames = (c: ExerciseChip, entries: readonly WorkoutEntry[]) =>
  c.unit.map((idx) => exerciseNameText(exOr(entries[idx]?.id ?? ''))).join(' + ')

/** "Exercise 2: Squat (Started)", or "Superset 3: ..." for a superset. */
export const chipLabel = (c: ExerciseChip, names: string) =>
  `${c.unit.length > 1 ? 'Superset' : 'Exercise'} ${c.n}: ${names} (${STATE_WORD[c.state]})`

/** The chip's classes: its state, and `cur` on the current one. */
export const chipClass = (c: ExerciseChip) => 'wchip ' + c.state + (c.current ? ' cur' : '')
