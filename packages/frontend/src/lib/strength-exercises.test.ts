import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { strengthExerciseRows, strengthExerciseRowsForMuscle, primaryMuscleOf } from './strength-exercises.ts'
import { registerCustom } from './exercises.ts'

const DAY = 86400000
const NOW = Date.UTC(2026, 7, 8, 12) // 2026-08-08 12:00 UTC

const CUSTOMS = [
  { id: 'bench', n: 'Bench Press', tg: 'chest', mg: 'triceps', sm: ['deltoids'] },
  { id: 'squat', n: 'Squat', tg: 'quadriceps', mg: 'glutes' },
  { id: 'fly', n: 'Cable Crossovers', tg: 'deltoids', mg: 'chest' },
  { id: 'pushdown', n: 'Triceps Pushdown', tg: 'triceps' },
  { id: 'undone', n: 'Undone Lift', tg: 'upper-back' },
  { id: 'stretch', n: 'Chest Stretch', tg: 'chest' },
]

beforeEach(() => registerCustom(CUSTOMS.map((e) => ({ ...e, custom: true, bp: e.tg, eq: '' }))))
afterEach(() => registerCustom([]))

function workout(dayAgo: number, entries: ({ id: string; n: string; muscleWeights: { 'upper-back': number }; sets: { phase: string; w: number; r: number; done: boolean; unit: string }[] }|{ id: string; n: string; muscleWeights: { chest: number }; sets: { phase: string; w: number; r: number; done: boolean }[] })[]|{ id: string; sets: { phase: string; w: number; r: number; done: boolean; unit: string }[] }[]|({ id: string; muscleSnapshot: { n: string; muscleWeights: { chest: number } }; sets: { phase: string; w: number; r: number; done: boolean }[] }|{ id: string; muscleSnapshot: { n: string; muscleWeights: { back: number } }; sets: { phase: string; w: number; r: number; done: boolean }[] })[]) {
  const d = new Date(NOW - dayAgo * DAY)
  const iso = d.toISOString().slice(0, 10)
  return { id: 'x' + iso, d: iso, start: NOW - dayAgo * DAY, unit: 'kg' as const, entries }
}

const bench = {
  id: 'bench',
  n: 'Bench Press',
  muscleWeights: { chest: 1, triceps: 0.4, deltoids: 0.4 },
  sets: [
    { phase: 'warmup' as const, w: 40, r: 8, done: true, unit: 'kg' as const },
    { phase: 'work' as const, w: 80, r: 8, done: true, unit: 'kg' as const },
    { phase: 'work' as const, w: 85, r: 6, done: true, unit: 'kg' as const },
  ],
}
// est 85x6 -> 102.0 ; 80x8 -> 101.3 ; warmup 40x8 -> 50.7 (must never win)

const squat = {
  id: 'squat',
  n: 'Squat',
  muscleWeights: { quadriceps: 1, glutes: 0.4 },
  sets: [{ phase: 'work' as const, w: 100, r: 5, done: true, unit: 'kg' as const }],
}
// est 100x5 -> 116.7 ; trained 30 days ago -> quadriceps decayed (30d - 14d = 16d / 28d half-life)

const fly = {
  id: 'fly',
  n: 'Cable Crossovers',
  muscleWeights: { chest: 0.4, deltoids: 1 },
  sets: [{ phase: 'work' as const, w: 20, r: 12, done: true, unit: 'kg' as const }],
}
// est 20x12 -> 28 ; chest is SECONDARY here

const pushdown = {
  id: 'pushdown',
  n: 'Triceps Pushdown',
  muscleWeights: { triceps: 1 },
  sets: [{ phase: 'work' as const, w: 30, r: 10, done: true, unit: 'kg' as const }],
}
// est 30x10 -> 40

const undone = {
  id: 'undone',
  n: 'Undone Lift',
  muscleWeights: { 'upper-back': 1 },
  sets: [{ phase: 'work' as const, w: 200, r: 5, done: false, unit: 'kg' as const }],
}

const noLoad = {
  id: 'stretch',
  n: 'Chest Stretch',
  muscleWeights: { chest: 0.4 },
  sets: [{ phase: 'work' as const, w: 0, r: 10, done: true }],
}

const unitState = (workouts: import('./domain-types.ts').Workout[]): import('./domain-types.ts').AppState => ({ unit: 'kg' as const, workouts })

describe('strengthExerciseRows', () => {
  it('lists every exercise with an estimate, warm-ups excluded, sorted by expected current 1RM', () => {
    const S = unitState([
      workout(3, [bench]),
      workout(30, [squat]),
      workout(3, [fly, pushdown]),
      workout(2, [undone, noLoad]),
    ])
    const rows = strengthExerciseRows(S, NOW)
    // undone (no completed set) and stretch (no load) have no estimate -> omitted
    expect(rows.map((r) => r.id).sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))).toEqual([
      'bench',
      'fly',
      'pushdown',
      'squat',
    ])
    // strongest expected current first: bench 102 > squat ~78.5 > pushdown 40 > fly 28
    expect(rows[0].id).toBe('bench')
    expect(requiredTestValue(rows.at(-1)).id).toBe('fly')
  })

  it('keeps warm-up sets out of the estimate and reports the date of the best work set', () => {
    const S = unitState([workout(3, [bench])])
    const rows = strengthExerciseRows(S, NOW)
    expect(rows).toHaveLength(1)
    expect(rows[0].est).toBe(102) // 85x6, not 80x8, not the 40x8 warm-up
    expect(rows[0].estDate).toBe('2026-08-05')
    expect(rows[0].primary).toBe('chest')
  })

  it('resolves real exercise names from the catalogue even when entries lack a name snapshot', () => {
    // Imported history entries are { id, sets, topW } - no `n` snapshot. The catalogue
    // (or the registered custom) must supply the display name, not the raw id.
    const nameless = { id: 'bench', sets: bench.sets } // no n, no muscleWeights
    const S = unitState([workout(3, [nameless])])
    const rows = strengthExerciseRows(S, NOW)
    expect(rows).toHaveLength(1)
    expect(rows[0].name).toBe('Bench Press')
    expect(rows[0].id).toBe('bench')
    const muscleRows = strengthExerciseRowsForMuscle(S, NOW, 'chest')
    expect(muscleRows[0].name).toBe('Bench Press')
  })

  it('uses nested exercise snapshots for a deleted custom exercise', () => {
    const deleted = {
      id: 'deleted-custom',
      muscleSnapshot: { n: 'Deleted custom', muscleWeights: { chest: 1 } },
      sets: [{ phase: 'work' as const, warmup: true, w: 80, r: 8, done: true, unit: 'kg' as const }],
    }
    const S = unitState([workout(3, [deleted])])
    const rows = strengthExerciseRows(S, NOW)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id: 'deleted-custom', name: 'Deleted custom', primary: 'chest', est: 101.3 })
    expect(strengthExerciseRowsForMuscle(S, NOW, 'chest')[0].name).toBe('Deleted custom')
  })

  it('applies the exercise own decay to the expected current 1RM', () => {
    const S = unitState([workout(3, [bench]), workout(30, [squat])])
    const rows = strengthExerciseRows(S, NOW)
    const benchRow = rows.find((r) => r.id === 'bench')
    const squatRow = rows.find((r) => r.id === 'squat')
    // bench last done 3 days ago -> still inside the 14-day full-retention plateau
    expect(requiredTestValue(benchRow).decay).toBe(1)
    expect(requiredTestValue(benchRow).current).toBe(102)
    // squat last done 30 days ago -> 16 days past the plateau at a 28-day half-life
    const squatDecay = 0.5 ** (16 / 28)
    expect(requiredTestValue(squatRow).decay).toBeCloseTo(squatDecay, 4)
    expect(requiredTestValue(squatRow).current).toBeCloseTo(Math.round(116.7 * squatDecay * 10) / 10, 2)
  })

  it('keeps the exercise own decay even when its muscle is kept fresh by other work', () => {
    // bench last done 30 days ago, but chest is fresh (fly trained 3 days ago): the row
    // speaks for the exercise, so bench still shows its own decline.
    const S = unitState([workout(30, [bench]), workout(3, [fly])])
    const rows = strengthExerciseRows(S, NOW)
    const benchRow = rows.find((r) => r.id === 'bench')
    const benchDecay = 0.5 ** (16 / 28)
    expect(requiredTestValue(benchRow).decay).toBeCloseTo(benchDecay, 4)
    expect(requiredTestValue(benchRow).current).toBeCloseTo(Math.round(102 * benchDecay * 10) / 10, 2)
  })

  it('uses a later completed duplicate for strength and its saved metadata', () => {
    const preparation = {
      id: 'deleted-duplicate',
      muscleSnapshot: { n: 'Preparation copy', muscleWeights: { chest: 1 } },
      sets: [{ phase: 'warmup' as const, w: 200, r: 5, done: true }],
    }
    const work = {
      id: 'deleted-duplicate',
      muscleSnapshot: { n: 'Working copy', muscleWeights: { back: 1 } },
      sets: [{ phase: 'work' as const, w: 100, r: 5, done: true }],
    }
    const S = unitState([workout(3, [preparation, work])])
    const before = structuredClone(S)
    const row = strengthExerciseRows(S, NOW)[0]
    expect(row).toMatchObject({
      id: 'deleted-duplicate',
      name: 'Working copy',
      primary: 'back',
      est: 116.7,
      current: 116.7,
    })
    expect(strengthExerciseRowsForMuscle(S, NOW, 'back')[0]).toMatchObject({ id: 'deleted-duplicate', weight: 1 })
    expect(strengthExerciseRowsForMuscle(S, NOW, 'chest')).toEqual([])
    expect(S).toEqual(before)
  })

  it('chooses deleted-exercise metadata from the newest workout date', () => {
    const newest = {
      id: 'deleted-by-date',
      muscleSnapshot: { n: 'Newest copy', muscleWeights: { back: 1 } },
      sets: [{ phase: 'work' as const, w: 100, r: 5, done: true }],
    }
    const older = {
      id: 'deleted-by-date',
      muscleSnapshot: { n: 'Older copy', muscleWeights: { chest: 1 } },
      sets: [{ phase: 'work' as const, w: 90, r: 5, done: true }],
    }
    const S = unitState([workout(3, [newest]), workout(30, [older])])
    const row = strengthExerciseRows(S, NOW)[0]
    expect(row).toMatchObject({ id: 'deleted-by-date', name: 'Newest copy', primary: 'back' })
    expect(strengthExerciseRowsForMuscle(S, NOW, 'back')[0]).toMatchObject({ name: 'Newest copy', weight: 1 })
    expect(strengthExerciseRowsForMuscle(S, NOW, 'chest')).toEqual([])
  })
})

describe('strengthExerciseRowsForMuscle', () => {
  it('lists primary and secondary exercises for the tapped muscle, with that muscle decay', () => {
    const S = unitState([workout(3, [bench, fly, pushdown])])
    const rows = strengthExerciseRowsForMuscle(S, NOW, 'chest')
    expect(rows.map((r) => r.id).sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))).toEqual([
      'bench',
      'fly',
    ])
    const benchRow = rows.find((r) => r.id === 'bench')
    const flyRow = rows.find((r) => r.id === 'fly')
    expect(requiredTestValue(benchRow).weight).toBe(1)
    expect(requiredTestValue(benchRow).primary).toBe('chest')
    expect(requiredTestValue(flyRow).weight).toBe(0.4)
    expect(requiredTestValue(flyRow).primary).toBe('front-delts') // a generic shoulder leads with the front head
    expect(requiredTestValue(flyRow).decay).toBe(1) // chest is at full retention
    expect(requiredTestValue(flyRow).current).toBe(28)
  })

  it('the tapped muscle filters the list; the row decay stays the exercise own', () => {
    const S = unitState([workout(3, [bench]), workout(30, [fly])])
    const rows = strengthExerciseRowsForMuscle(S, NOW, 'triceps')
    const benchRow = rows.find((r) => r.id === 'bench')
    // bench trains triceps secondarily (0.4), so it appears under the tapped triceps -
    // but the decay is bench's own (3 days ago -> full), not triceps' stale muscle value.
    expect(requiredTestValue(benchRow).weight).toBe(0.4)
    expect(requiredTestValue(benchRow).primary).toBe('chest')
    expect(requiredTestValue(benchRow).decay).toBe(1)
    expect(requiredTestValue(benchRow).current).toBe(102)
  })

  it('returns nothing for a muscle nothing trains', () => {
    const S = unitState([workout(3, [bench])])
    expect(strengthExerciseRowsForMuscle(S, NOW, 'biceps')).toEqual([])
  })

  it('does not expose zero-weight historical mappings as strength rows', () => {
    const zeroMapped = {
      id: 'deleted-zero-mapped',
      muscleSnapshot: { n: 'Zero mapped', muscleWeights: { chest: 1, biceps: 0 } },
      sets: [{ phase: 'work' as const, w: 80, r: 8, done: true, unit: 'kg' as const }],
    }
    const S = unitState([workout(3, [zeroMapped])])

    expect(strengthExerciseRowsForMuscle(S, NOW, 'chest')).toHaveLength(1)
    expect(strengthExerciseRowsForMuscle(S, NOW, 'biceps')).toEqual([])
  })
})

describe('primaryMuscleOf', () => {
  it('prefers the catalogue, then the logged snapshot, and handles missing metadata', () => {
    expect(requiredTestValue(primaryMuscleOf({ id: 'bench', muscleWeights: {} })).slug).toBe('chest') // catalogue wins
    expect(requiredTestValue(primaryMuscleOf({ muscleWeights: { chest: 1, triceps: 0.4 } })).slug).toBe('chest') // snapshot fallback
    expect(requiredTestValue(primaryMuscleOf(Object.assign({ id: 'legacy' }, { tg: 'back', mg: 'biceps' }))).slug).toBe('lats') // canonicalised: the old "Lats & upper back" reads as both, the lats first
    expect(primaryMuscleOf({})).toBeNull()
    expect(primaryMuscleOf(null)).toBeNull()
  })

  it('never selects an explicit zero as the primary muscle', () => {
    expect(primaryMuscleOf({ muscleWeights: { chest: 0, biceps: 0 } })).toBeNull()
    expect(primaryMuscleOf({ muscleWeights: { chest: 1, biceps: 0 } })).toEqual({ slug: 'chest', weight: 1 })
  })
})
