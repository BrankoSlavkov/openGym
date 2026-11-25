import { requiredTestValue } from '../test-required.ts'
import { describe, it, expect } from 'vite-plus/test'
import { workoutsCSV, WORKOUT_COLUMNS } from './export-csv.ts'
import { parseCSV } from './csv.test-util.ts'
import { buildPlanBundle, parsePlan } from './plan-share.ts'
import { mergeStates } from './sync-merge.ts'

// Tempo (#572) has to survive every way a profile leaves the app and comes back: the CSV, a
// shared plan, and a sync between two devices.

const workout = {
  id: 'w1',
  d: '2026-11-02',
  start: 1,
  entries: [
    {
      id: '0025',
      target: { sets: 2, reps: 8, tempo: '3-1-1-0' },
      sets: [
        { w: 60, r: 8, done: true },
        { w: 60, r: 6, done: true, tempo: '5-0-1-0' },
      ],
    },
  ],
}

describe('tempo in the CSV', () => {
  it('writes the set’s tempo, its own or the exercise’s', () => {
    const text = workoutsCSV({ unit: 'kg' as const, workouts: [workout] })
    const rows = parseCSV(text.replace(/^﻿/, ''))
    const col = rows[0].indexOf('tempo')
    expect(col).toBe(WORKOUT_COLUMNS.indexOf('tempo'))
    expect(rows.slice(1).map((r) => r[col])).toEqual(['3-1-1-0', '5-0-1-0'])
  })
  it('writes nothing for a set without one', () => {
    const text = workoutsCSV({
      unit: 'kg' as const,
      workouts: [{ ...workout, entries: [{ id: '0025', sets: [{ w: 60, r: 8, done: true }] }] }],
    })
    const rows = parseCSV(text.replace(/^﻿/, ''))
    expect(rows[1][rows[0].indexOf('tempo')]).toBe('')
  })
})

describe('tempo in a shared plan', () => {
  const plan = (ex: { tempo?: string }): import('./domain-types.ts').AppState => ({
    unit: 'kg' as const,
    week: {},
    customEx: [] as import('./domain-types.ts').CustomExercise[],
    routines: [{ id: 'r1', name: 'Push', ex: [{ id: '0025', mode: 'reps' as const, sets: 3, reps: 8, weight: 60, ...ex }] }],
  })
  it('travels with the exercise', () => {
    const back = parsePlan(JSON.stringify(buildPlanBundle(plan({ tempo: '3110' }), 'P'))).routines[0].ex[0]
    expect(back.tempo).toBe('3-1-1-0')
  })
  it('a file with a broken tempo arrives without one', () => {
    const bundle = buildPlanBundle(plan({}), 'P')
    bundle.routines[0].ex[0].tempo = '<script>'
    expect(parsePlan(JSON.stringify(bundle)).routines[0].ex[0].tempo).toBeUndefined()
  })
})

describe('tempo in a sync', () => {
  it('a routine’s tempo set on one device is kept by the merge', () => {
    const base = {
      _ts: 1,
      routines: [{ id: 'r1', name: 'Push', ex: [{ id: '0025', sets: 3, reps: 8 }] }],
      workouts: [] as import('./domain-types.ts').Workout[],
    }
    const mine = {
      ...base,
      _ts: 3,
      routines: [{ id: 'r1', name: 'Push', _ts: 3, ex: [{ id: '0025', sets: 3, reps: 8, tempo: '3-1-1-0' }] }],
    }
    const theirs = { ...base, _ts: 2, workouts: [{ id: 'w9', d: '2026-11-01', entries: [] as import('./domain-types.ts').WorkoutEntry[] }] }
    const out = mergeStates(mine, theirs)
    expect(requiredTestValue(out.routines)[0].ex[0].tempo).toBe('3-1-1-0')
    expect(requiredTestValue(out.workouts).map((w) => w.id)).toEqual(['w9'])
  })
})
