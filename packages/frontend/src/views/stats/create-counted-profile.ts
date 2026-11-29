// The profile with the exercises kept out of progression left out of its history
// (lib/counted-log.ts). countedS makes a new history with every copy of the profile once anything is
// left out; here it stays the same list until the workouts, or which routines are a deload, change,
// so what is worked out from it is kept too.
import { createMemo, type Accessor } from 'solid-js'
import { countedWorkouts } from '../../lib/counted-log.ts'
import { createDepsMemo } from '../../solid/create-deps-memo.ts'
import type { ProfileState } from '../../store/useStore.ts'

export function createCountedProfile(profile: Accessor<ProfileState>): Accessor<ProfileState> {
  const deloads = createMemo(() =>
    (profile().routines || [])
      .filter((r) => r?.excludeFromProgression === true)
      .map((r) => r.id)
      .join('\n'),
  )
  const workouts = createDepsMemo(
    () => [profile().workouts, deloads()],
    () => countedWorkouts(profile().workouts, profile().routines),
  )
  return createMemo(() => {
    const S = profile()
    const counted = workouts()
    return counted === S.workouts ? S : { ...S, workouts: counted }
  })
}
