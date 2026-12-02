// The profile fields each part of the Coach's screens reads (solid/create-profile-view.ts), so an
// edit of anything else does not check a proposal or walk the history again. coach-fields.test.ts
// runs every calculation over a profile that records its reads. The own exercises are registered by
// id for every lookup (lib/exercises.ts), so they decide how an exercise is called everywhere.
import type { ProfileState } from '../../store/useStore.ts'

const fields = <F extends readonly (keyof ProfileState)[]>(...list: F): F => list

export const COACH_FIELDS = {
  /** What a change is called, its values, and whether it still matches the plan. */
  plan: fields('routines', 'week', 'programmes', 'customEx'),
  /** The figures under a proposal and a debrief. */
  insights: fields('workouts', 'customEx', 'bodyweight', 'targetW', 'unit', 'volumeWarmups', 'volumeBodyweight'),
  /** A change to the running workout. */
  adapt: fields('active', 'customEx'),
} as const
