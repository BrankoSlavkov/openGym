// The profile fields each part of Stats reads (solid/create-profile-view.ts): what is not listed
// can change without the history being walked again. stats-fields.test.ts runs every calculation
// over a profile that records its reads, and fails when one reads a field its list leaves out.
import type { ProfileState } from '../../store/useStore.ts'

type Fields = readonly (keyof ProfileState)[]
const fields = <F extends Fields>(...list: F): F => list

// The own exercises are registered by id for every lookup (lib/exercises.ts), so they decide how a
// logged entry reads even where no calculation names them.
const LOG = fields('workouts', 'customEx')
// How an exercise is called (lib/exercise-name.ts): module-level, set from these.
const NAMES = fields('exAliases', 'exShownName')
const VOLUME = fields('unit', 'volumeWarmups', 'volumeBodyweight', 'bodyweight')
// How one lift is read: its unit, what its weight means, its figures' units.
const LIFT = fields(...LOG, ...NAMES, 'unit', 'speedUnit', 'dbLoad', 'exUnit', 'oneRmFormula', 'bands')

export const STATS_FIELDS = {
  lifetime: fields(...LOG, ...VOLUME),
  streak: fields(
    'workouts',
    'weekStart',
    'streakRule',
    'streakExcuse',
    'dayNotes',
    'recoveryStreak',
    'recoverySessions',
    'activityStreak',
    'activities',
  ),
  challenges: fields(...LOG, ...VOLUME, 'weekStart', 'challenges', 'monthlyChallenges', 'modules'),
  cardio: fields(...LOG, 'unit', 'weekStart', 'speedUnit', 'cardioGoal', 'cardioGoals', 'activities'),
  heatmap: fields(...LOG, ...VOLUME, 'weekStart', 'dayNotes'),
  levels: fields(...LOG, ...NAMES, 'unit', 'bodyweight', 'dbLoad', 'oneRmFormula', 'sex', 'birthYear'),
  lift: LIFT,
  relative: fields(...LIFT, 'bodyweight'),
  plan: fields('routines', 'week', 'queue', 'customEx'),
  sets: fields(...LOG, 'weekStart'),
  targets: fields('muscleTargets'),
  recovery: fields(...LOG, 'unit', 'bodyweight', 'activities', 'activityRecovery'),
  strengthRows: fields(...LOG, ...NAMES, 'unit', 'dbLoad', 'oneRmFormula'),
  effort: fields(...LOG, 'unit', 'bodyweight', 'weekStart', 'effort', 'modules'),
  hasEffort: fields(...LOG),
  scale: fields('workouts', 'effort', 'modules'),
  time: fields(...LOG, ...NAMES),
} as const
