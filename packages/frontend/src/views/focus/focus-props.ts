// What the workout hands Focus, React or Solid.
import type { BlockCallbacks } from '../workout-block-types.ts'

export interface FocusViewProps extends Pick<
  BlockCallbacks,
  | 'onToggle'
  | 'onToggleSide'
  | 'onField'
  | 'onMutateSet'
  | 'onStartTimed'
  | 'onAddSet'
  | 'onAddWarmup'
  | 'onRemoveSetAt'
  | 'onProgressionSettings'
  | 'onSwap'
  | 'onRemoveExercise'
  | 'onNoProg'
  | 'busy'
> {
  entryIdx: number
  /** The exercise's superset unit: its entry indexes, just [entryIdx] when it stands alone. */
  unit: readonly number[]
  onSelectEntry: (idx: number) => void
  onAdvanceUnit: () => void
  onPairPrev?: (() => void) | null
  onPairNext?: (() => void) | null
  onUnpair: () => void
  /** Bumped when entries move, so stored set pointers are dropped. */
  pointerEpoch: number
}
