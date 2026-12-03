// The in-workout settings sheet's reads and writes (v1.3.11), for the React
// (WorkoutSettingsSheet.tsx) and Solid (WorkoutSettingsSheet.solid.tsx) sheets alike
// (migration-plan.md, E1). Every write is the same S.* field as Settings → Workout and Settings →
// Timer alerts, so a change here sticks for the next session too. The one exception is Layout: the
// running session may carry its own layout from the ⋯ menu (S.active.workoutView), and choosing one
// here clears that, or the saved choice would not show until the next workout.
import { useStore, type ProfileState } from '../../store/useStore.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { unlock } from '../../lib/sound.ts'
import { REST_MAX } from '../../lib/duration.ts'
import { durationSheet } from '../DurationWheel.solid.tsx'

type Layout = 'cards' | 'list' | 'compact'
type Gif = 'full' | 'mini' | 'off'

const update = (fn: (s: ProfileState) => void) => useStore.getState().update(fn)

/** The layout the running workout shows: its own from the ⋯ menu, else the saved one. */
export const wsLayout = (S: Pick<ProfileState, 'active' | 'workoutView'>): Layout => {
  const preferred = S.active?.workoutView || S.workoutView
  return preferred === 'list' || preferred === 'compact' ? preferred : 'cards'
}
export const wsGif = (S: Pick<ProfileState, 'gifSize'>): Gif =>
  S.gifSize === 'mini' || S.gifSize === 'off' ? S.gifSize : 'full'

export const LAYOUT_OPTIONS: { value: Layout; label: string }[] = [
  { value: 'cards', label: 'Cards' },
  { value: 'list', label: 'List' },
  { value: 'compact', label: 'Compact' },
]
export const EFFORT_OPTIONS: { value: 'none' | 'rir' | 'rpe'; label: string }[] = [
  { value: 'none', label: 'Off' },
  { value: 'rir', label: 'RIR' },
  { value: 'rpe', label: 'RPE' },
]
export const GIF_OPTIONS: { value: Gif; label: string }[] = [
  { value: 'full', label: 'Full' },
  { value: 'mini', label: 'Small' },
  { value: 'off', label: 'Hidden' },
]

/** The rest timer on the wheel, 0:00 being off. */
export const pickRest = (restSec: number | undefined) =>
  durationSheet({
    title: 'Rest timer',
    value: restSec,
    max: REST_MAX,
    off: 'Off',
    footer: 'Scroll to 0:00 to turn the rest timer off.',
    onDone: (v) =>
      update((s) => {
        s.restSec = v
      }),
  })

// A tap: unlock the audio now so a rest ending before the next tick can sound (iOS, #152).
export const setSound = (v: boolean) => {
  if (v) unlock(true)
  update((s) => {
    s.sound = v
  })
}
export const setVibrate = (v: boolean) =>
  update((s) => {
    s.vibrate = v
  })
export const setTimerFlash = (v: boolean) =>
  update((s) => {
    s.timerFlash = v
  })
export const setKeepAwake = (v: boolean) =>
  update((s) => {
    s.keepAwake = v
  })
export const setLayout = (v: Layout) =>
  update((s) => {
    s.workoutView = v
    if (s.active) delete s.active.workoutView
  })
export const setEffort = (v: 'none' | 'rir' | 'rpe') =>
  update((s) => {
    s.effort = v
    delete s.showRir
  })
export const setSwipeSets = (v: boolean) =>
  update((s) => {
    s.wc = { ...workoutControls(s), swipeSets: v }
  })
export const setGif = (v: Gif) =>
  update((s) => {
    s.gifSize = v
  })
