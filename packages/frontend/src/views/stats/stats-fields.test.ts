// @vitest-environment happy-dom
// Stats keeps what it worked out until a field in STATS_FIELDS changes. A field a calculation reads
// that its list leaves out would leave an old figure on screen, so every calculation is run here
// over a profile that records what is read from it.
import { describe, expect, it } from 'vite-plus/test'
import { cardioWeekModel } from '../../components/cardio-week-core.ts'
import { heatmapModel } from '../../components/heatmap-core.ts'
import { levelRows } from '../../components/strength-level-core.ts'
import { activityStimuli } from '../../lib/activities.ts'
import { challengesOn, monthChallenges, progressOf, shelfOf } from '../../lib/challenges.ts'
import { buildDemoState } from '../../lib/demoSeed.ts'
import {
  displayScale,
  effortHistogram,
  effortSummary,
  effortWeeks,
  hasEffort,
  hasEstimableEffort,
} from '../../lib/effort.ts'
import { exConverted } from '../../lib/ex-unit.ts'
import { effortOf, lifetimeVolume } from '../../lib/history.ts'
import { lifetimeTotals } from '../../lib/lifetime.ts'
import { loadOfWeeklyPlan } from '../../lib/muscles.ts'
import { best1RM, e1rmSeries, formulaOf } from '../../lib/onerm.ts'
import { sexOf } from '../../lib/strength-level.ts'
import { strengthExerciseRowsForMuscle } from '../../lib/strength-exercises.ts'
import { streakInfo } from '../../lib/streak.ts'
import { DEF, type ProfileState } from '../../store/useStore.ts'
import { exerciseList, readExercise } from './exercise-progress-model.ts'
import { muscleRows, muscleRow, weekAt, workoutsIn } from './muscle-sets-model.ts'
import { relativeModel } from './relative-strength-model.ts'
import { profileBodyweightKg } from './shared.ts'
import { STATS_FIELDS } from './stats-fields.ts'

const now = Date.now()
const today = new Date(now).toISOString().slice(0, 10)
const demo = (): ProfileState => Object.assign(structuredClone(DEF), buildDemoState())

// Settings that make a calculation read more than it does on the plain example profile.
const VARIANTS: Partial<ProfileState>[] = [
  {},
  { volumeBodyweight: true, volumeWarmups: true, unit: 'lb' },
  {
    activities: { a: { id: 'a', d: today, sport: 'run', min: 30, km: 5, start: now - 36e5 } },
    activityRecovery: true,
    activityStreak: true,
    recoverySessions: { r: { id: 'r', d: today, kind: 'sauna', min: 15 } },
    recoveryStreak: true,
    cardioGoals: [{ kind: 'run', unit: 'km', v: 5 }],
  } as unknown as Partial<ProfileState>,
  { effort: 'none', sex: 'female', birthYear: 1990, muscleTargets: { chest: [8, 12] } },
]

const lifts = (S: ProfileState) => exerciseList(S).ids.slice(0, 6)
const CALCULATIONS: Record<keyof typeof STATS_FIELDS, (S: ProfileState) => unknown> = {
  lifetime: (S) => [lifetimeVolume(S), lifetimeTotals(S), S.unit],
  streak: (S) => streakInfo(S),
  challenges: (S) => {
    const month = monthChallenges(S, today.slice(0, 7))
    return [challengesOn(S), month && progressOf(S, month), shelfOf(S), S.unit]
  },
  cardio: cardioWeekModel,
  heatmap: (S) => [heatmapModel({ S, metric: 'vol' }), heatmapModel({ S, metric: 'time' })],
  levels: (S) => [levelRows(S), sexOf(S), S.unit],
  lift: (S) => {
    const list = exerciseList(S)
    return lifts(S).map((id) => [
      exConverted(S, id),
      readExercise(S, id, list),
      e1rmSeries(S, id),
      best1RM(S, id),
      formulaOf(S),
    ])
  },
  relative: (S) => lifts(S).map((id) => relativeModel(S, id, 'reps')),
  plan: loadOfWeeklyPlan,
  sets: (S) => [workoutsIn(S, 7, weekAt(S, 0), now), workoutsIn(S, 30, '', now)],
  targets: (S) => muscleRows((m) => muscleRow(S, m, 1, 1)),
  recovery: (S) => [activityStimuli(S, now), profileBodyweightKg(S), S.unit, S.workouts],
  strengthRows: (S) => ['chest', 'quadriceps', 'abs'].map((m) => strengthExerciseRowsForMuscle(S, now, m)),
  effort: (S) => [
    displayScale(S),
    effortOf(S),
    effortSummary(S, 90),
    effortWeeks(S, 90),
    effortHistogram(S, 0),
    profileBodyweightKg(S),
  ],
  hasEffort: (S) => [hasEffort(S), hasEstimableEffort(S)],
  scale: displayScale,
  time: (S) => S.workouts,
}

describe('STATS_FIELDS names every field its calculation reads', () => {
  it.each(Object.keys(CALCULATIONS) as (keyof typeof STATS_FIELDS)[])('%s', (name) => {
    const read = new Set<PropertyKey>()
    for (const variant of VARIANTS) {
      const S = new Proxy(Object.assign(demo(), variant), {
        get: (profile, key) => {
          read.add(key)
          return Reflect.get(profile, key)
        },
      })
      CALCULATIONS[name](S)
    }
    const listed: readonly PropertyKey[] = STATS_FIELDS[name]
    expect([...read].filter((key) => !listed.includes(key))).toEqual([])
  })
})
