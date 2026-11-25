import { useStore } from '../store/useStore.ts'
import ActiveWorkout from './workout/ActiveWorkout.tsx'
import StartChooser from './workout/StartChooser.tsx'

// The workout screen: the running session (workout/ActiveWorkout.tsx), or the start chooser
// (workout/StartChooser.tsx) while none runs. Its parts live in views/workout/.
export { deleteActiveSet, undoDeleteSet, copyActiveSet, removeActiveExercise } from './workout/set-ops.ts'
export type { DeletedSet } from './workout/set-ops.ts'
export { HINT_QUIET_MS, _resetHintQuiet } from './workout/swipe-hint.ts'

export default function Workout() {
  const active = useStore((s) => s.S.active)
  return active ? <ActiveWorkout A={active} /> : <StartChooser />
}
