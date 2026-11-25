import { requiredTestValue } from '../test-required.ts'
import { describe, expect, it } from 'vite-plus/test'
import { countChanges, syncFingerprint } from './sync-changes.ts'

const workout = (id: string, d: string = '2026-09-01') => ({ id, d, start: 1, entries: [] as import('./domain-types.ts').WorkoutEntry[] })
const state = (over: Partial<import('./domain-types.ts').AppState> = {}): import('./domain-types.ts').AppState => ({
  _ts: 100,
  unit: 'kg' as const,
  restSec: 90,
  week: { 1: ['r1'] },
  workouts: [workout('w1'), workout('w2', '2026-09-02')],
  bodyweight: [{ d: '2026-09-01', w: 80 }],
  routines: [{ id: 'r1', name: 'Push', ex: [] as import('./domain-types.ts').RoutineSlot[] }],
  customEx: [] as import('./domain-types.ts').CustomExercise[],
  exWeights: { sq: { w: 100 } },
  ...over,
})
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

describe('counting what the server has not seen', () => {
  it('nothing, when the copy is the one the server has', () => {
    const S = state()
    expect(countChanges(clone(S), syncFingerprint(S))).toBe(0)
  })

  it('one per added, edited or removed entry', () => {
    const fp = syncFingerprint(state())
    const S = state()
    requiredTestValue(S.workouts).push(workout('w3', '2026-09-03')) // added
    requiredTestValue(requiredTestValue(S.workouts)[0].entries).push({ id: 'bench', sets: [] as import('./domain-types.ts').SetRow[] }) // edited
    S.bodyweight = [] // removed
    requiredTestValue(S.routines)[0].name = 'Push A' // edited
    expect(countChanges(S, fp)).toBe(4)
  })

  it('settings, the plan and working weights count as one change together', () => {
    const fp = syncFingerprint(state())
    expect(countChanges(state({ restSec: 60, week: {}, exWeights: {} }), fp)).toBe(1)
  })

  it('the stamp, the revision and the running workout are not changes', () => {
    const fp = syncFingerprint(state())
    expect(countChanges(state({ _ts: 999, _rev: 7, active: { id: 'running', entries: [] } }), fp)).toBe(0)
  })

  it('unknown without a fingerprint to compare with', () => {
    expect(countChanges(state(), null)).toBeNull()
  })
})
