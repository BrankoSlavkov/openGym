// The workout screen: the running session (workout/ActiveWorkout.tsx), or the start chooser
// (workout/StartChooser.tsx) while none runs. Its parts live in views/workout/.
import { Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import type { ScreenProps } from '../shell/views.ts'
import ActiveWorkout from './workout/ActiveWorkout.tsx'
import StartChooser from './workout/StartChooser.tsx'

export default function Workout(_props: Partial<ScreenProps>) {
  const running = useStore.select((s) => !!s.S.active)
  return (
    <Show when={running()} fallback={<StartChooser />}>
      <ActiveWorkout />
    </Show>
  )
}
