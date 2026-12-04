import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { beginWorkout } from './sheets.ts'
import { EXDB } from './lib/exercises.ts'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { interact } from './test-mount.ts'

const clone = (
  v: Pick<
    ProfileState,
    | 'week'
    | 'rotation'
    | 'unit'
    | 'restSec'
    | 'restPauseSec'
    | 'sound'
    | 'soundOnSilent'
    | 'timerFlash'
    | 'timedSetOvertime'
    | 'keepAwake'
    | 'theme'
    | 'accent'
    | 'body'
    | 'targetW'
    | 'rateGoal'
    | 'bodyweight'
    | 'routines'
    | 'dayPlan'
    | 'dayNotes'
    | 'dayForm'
    | 'measurements'
    | 'measurementEnabled'
    | 'customMeasurements'
    | 'measureUnit'
    | 'queue'
    | 'scheduleMode'
    | 'programmes'
    | 'programme'
    | 'exWeights'
    | 'workouts'
    | 'active'
    | 'customEx'
    | 'gifSize'
    | 'heatmapMetric'
    | 'volumeWarmups'
    | 'volumeBodyweight'
    | 'workoutView'
    | 'collapseCompleted'
    | 'exerciseView'
    | 'wc'
    | 'hints'
    | 'reminder'
    | 'effort'
    | 'equipProfiles'
    | 'activeEquipId'
    | 'equipFilterOn'
    | 'exNotes'
    | 'exAliases'
    | 'exShownName'
    | 'favEx'
    | 'weekStart'
    | 'wdec'
    | 'speedUnit'
    | 'barWeights'
    | 'plates'
    | 'loadKind'
    | 'dbLoad'
    | 'dumbbells'
    | 'stackWeights'
    | 'exUnit'
    | 'showWeightCard'
    | 'weighIn'
    | 'connStatus'
    | 'shareMap'
    | 'shareHide'
    | 'connLocal'
    | 'startFrom'
    | 'warmupAuto'
    | 'lastFrom'
    | 'progDefault'
    | 'logRef'
    | 'balanceTemplate'
    | 'balanceOverrides'
  >,
) => JSON.parse(JSON.stringify(v))
const ids = EXDB.filter((e) => e.bp !== 'cardio')
  .slice(0, 3)
  .map((e) => e.id)

function install(
  routines: (
    | {
        id: string
        name: string
        emoji: string
        prog: string
        ex: { id: string; sets: number; reps: number; weight: number }[]
        excludeFromProgression?: undefined
      }
    | {
        id: string
        name: string
        emoji: string
        excludeFromProgression: boolean
        ex: { id: string; sets: number; reps: number; weight: number }[]
        prog?: undefined
      }
  )[],
  week = {},
) {
  const S = clone(DEF)
  S.routines = routines
  S.week = week
  S.active = null
  S.workouts = []
  useStore.setState({ S, user: null })
}

beforeEach(() => {
  localStorage.clear()
  useUI.setState({ sheets: [] })
  install([
    { id: 'strength', name: 'Strength', emoji: '🏋️', prog: 'off', ex: [{ id: ids[0], sets: 3, reps: 5, weight: 60 }] },
    {
      id: 'core',
      name: 'Core',
      emoji: '🧘',
      prog: 'off',
      ex: [
        { id: ids[1], sets: 3, reps: 12, weight: 0 },
        { id: ids[2], sets: 3, reps: 10, weight: 0 },
      ],
    },
    {
      id: 'rehab',
      name: 'Rehab',
      emoji: '🩹',
      excludeFromProgression: true,
      ex: [{ id: ids[1], sets: 2, reps: 15, weight: 5 }],
    },
  ])
})

describe('beginWorkout with a routine-id list', () => {
  it('concatenates the routines’ entries in order, stamps rid, derives the name', () => {
    interact(() => beginWorkout(['strength', 'core'], null))
    const a = useStore.getState().S.active
    expect(requiredTestValue(a).routineIds).toEqual(['strength', 'core'])
    expect(requiredTestValue(a).name).toBe('Strength + Core')
    expect(requiredTestValue(a).entries.map((e) => e.rid)).toEqual(['strength', 'core', 'core'])
    expect(a).not.toHaveProperty('routineId')
    expect(a).not.toHaveProperty('excludeFromProgression')
  })

  it('a single-element list is an ordinary single-routine session', () => {
    interact(() => beginWorkout(['strength'], null))
    const a = useStore.getState().S.active
    expect(requiredTestValue(a).routineIds).toEqual(['strength'])
    expect(requiredTestValue(a).name).toBe('Strength')
    expect(requiredTestValue(a).entries.every((e) => e.rid === 'strength')).toBe(true)
  })

  it('an empty list is a freestyle session — no entries, no rid', () => {
    interact(() => beginWorkout([], null))
    const a = useStore.getState().S.active
    expect(requiredTestValue(a).routineIds).toEqual([])
    expect(requiredTestValue(a).name).toBe('Freestyle')
    expect(requiredTestValue(a).entries).toEqual([])
  })

  it('carries a merged excluded routine’s per-entry noProg', () => {
    interact(() => beginWorkout(['strength', 'rehab'], null))
    const a = useStore.getState().S.active
    expect(requiredTestValue(requiredTestValue(a).entries.find((e) => e.rid === 'rehab')).noProg).toBe(true)
    expect(requiredTestValue(requiredTestValue(a).entries.find((e) => e.rid === 'strength')).noProg).toBeUndefined()
  })

  it('drops an unknown id and de-dupes a repeat (first wins)', () => {
    interact(() => beginWorkout(['core', 'gone', 'core'], null))
    expect(requiredTestValue(useStore.getState().S.active).routineIds).toEqual(['core'])
  })
})

describe('beginWorkout with leftovers first (#985)', () => {
  it("puts the exercises the last session skipped first, with their own rid, and keeps today's routines", () => {
    const lead = {
      key: 'w1',
      d: '2026-11-05',
      routines: [{ id: 'core', name: 'Core' }],
      ex: [{ rid: 'core', id: ids[2] }],
    }
    interact(() => beginWorkout(['strength'], null, { lead }))
    const a = useStore.getState().S.active
    expect(requiredTestValue(a).entries.map((e) => [e.id, e.rid])).toEqual([
      [ids[2], 'core'],
      [ids[0], 'strength'],
    ])
    expect(requiredTestValue(a).routineIds).toEqual(['strength'])
    expect(requiredTestValue(a).name).toBe('Strength')
  })
  it('leftovers alone are named after their routine', () => {
    const lead = {
      key: 'w1',
      d: '2026-11-05',
      routines: [{ id: 'core', name: 'Core' }],
      ex: [{ rid: 'core', id: ids[1] }],
    }
    interact(() => beginWorkout([], null, { lead }))
    const a = useStore.getState().S.active
    expect(requiredTestValue(a).name).toBe('Core')
    expect(requiredTestValue(a).routineIds).toEqual([])
    expect(requiredTestValue(a).entries.map((e) => e.id)).toEqual([ids[1]])
  })
})
