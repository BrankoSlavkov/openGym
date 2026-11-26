// What a dumbbell or kettlebell weight means (issue #474, lib/dumbbells.ts): the picks and the line
// under them, for DbLoadPicker.solid.tsx (migration-plan.md, B3; the React one went in B7).
import type { DbLoadMode } from '../../../lib/domain-types.ts'

export const DB_LOAD_OPTIONS: { value: DbLoadMode; label: string }[] = [
  { value: 'as', label: 'As entered' },
  { value: 'each', label: 'Each' },
  { value: 'total', label: 'Both' },
]

/** What the pick does to the numbers; `one` is a one-arm lift. */
export const dbLoadNote = (value: DbLoadMode, one: boolean) =>
  value === 'each'
    ? one
      ? 'The weight of the one you hold. One arm, so it counts once.'
      : 'The weight of one, so 20 means 20 in each hand. Volume counts both.'
    : value === 'total'
      ? 'Both together, so 40 means two 20s.'
      : 'Counted as you type it, the way it always was.'
