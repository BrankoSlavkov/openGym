/** @jsxImportSource @solidjs/web */
// The workout screen: the running session (workout/ActiveWorkout.solid.tsx), or the start chooser
// (workout/StartChooser.solid.tsx) while none runs. Its parts live in views/workout/.
import { Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import type { ScreenProps } from '../shell/solid-views.ts'
import ActiveWorkout from './workout/ActiveWorkout.solid.tsx'
import StartChooser from './workout/StartChooser.solid.tsx'

export default function Workout(_props: Partial<ScreenProps>) {
  const running = useStore.select((s) => !!s.S.active)
  return (
    <Show when={running()} fallback={<StartChooser />}>
      <ActiveWorkout />
    </Show>
  )
}
