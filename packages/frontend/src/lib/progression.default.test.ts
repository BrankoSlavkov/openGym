import { requiredTestValue } from '../test-required.ts'
import { describe, it, expect } from 'vite-plus/test'
import { policyFor, profileRule, nextPrescription } from './progression.ts'
import { EXDB, isAssisted } from './exercises.ts'

// A plainly loaded lift, as in progression.test.ts.
const LIFT = requiredTestValue(EXDB.find(
  (e) =>
    e.bp !== 'cardio' &&
    !['upper legs', 'lower legs', 'back', 'hips', 'glutes'].includes(e.bp) &&
    !['body weight', 'band', 'resistance band'].includes(e.eq) &&
    !isAssisted(e.id),
)).id
const clean = (progDefault?: import('./domain-types.ts').AppState['progDefault']): import('./domain-types.ts').AppState => ({
  unit: 'kg' as const,
  ...(progDefault ? { progDefault } : {}),
  workouts: [
    {
      d: '2026-01-01',
      entries: [
        { id: LIFT, target: { sets: 3, reps: 5, weight: 60 }, sets: [5, 5, 5].map((r) => ({ w: 60, r, done: true })) },
      ],
    },
  ],
})
const cfg = { id: LIFT, sets: 3, reps: 5, weight: 60 }

describe('the profile’s default progression rule', () => {
  it('is linear when the profile has none, or an unknown one', () => {
    expect(profileRule({})).toBe('linear')
    expect(profileRule(null)).toBe('linear')
    expect(profileRule({ progDefault: 'time' })).toBe('linear')
    expect(profileRule({ progDefault: 'off' })).toBe('off')
    expect(profileRule({ progDefault: 'double' })).toBe('double')
  })

  it('applies to a reps exercise only when neither it nor its routine sets a rule', () => {
    expect(policyFor(cfg, {}, 'reps', 'off')).toBe('off')
    expect(policyFor(cfg, {}, 'reps')).toBe('linear')
    expect(policyFor(cfg, { prog: 'linear' as const }, 'reps', 'off')).toBe('linear')
    expect(policyFor({ ...cfg, prog: 'double' as const }, {}, 'reps', 'off')).toBe('double')
    expect(policyFor({ id: LIFT, mode: 'time' as const, sec: 30 }, {}, 'time', 'linear')).toBe('off')
  })

  it('decides the next session: Off keeps the weight, the default still adds a step', () => {
    expect(nextPrescription(clean('off'), cfg, {})).toMatchObject({ kind: 'off' })
    expect(nextPrescription(clean(), cfg, {})).toMatchObject({ kind: 'up', weight: 62.5 })
    expect(nextPrescription(clean('off'), cfg, { prog: 'linear' as const })).toMatchObject({ kind: 'up', weight: 62.5 })
  })
})
