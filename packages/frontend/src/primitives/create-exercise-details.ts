// The Solid side of useExerciseDetails (lib/exercise-details.ts): an accessor that changes once the
// exercise steps and descriptions have loaded in their own chunk, so a memo that reads it and then
// instrFor / descFor runs again (migration-plan.md, B4).
import { createSignal, onSettled, untrack, type Accessor } from 'solid-js'
import { exerciseDetailsVersion, subscribeExerciseDetails } from '../lib/exercise-details.ts'

export function createExerciseDetails(): Accessor<number> {
  const [version, setVersion] = createSignal(untrack(exerciseDetailsVersion))
  onSettled(() => {
    // A load that landed between creation and now is picked up here.
    setVersion(exerciseDetailsVersion())
    return subscribeExerciseDetails(() => setVersion(exerciseDetailsVersion()))
  })
  return version
}
