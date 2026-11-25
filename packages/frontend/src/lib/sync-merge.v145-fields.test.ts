import type { AppState } from './domain-types.ts'
import { requiredTestValue } from '../test-required.ts'
// QA 1.4.5: two devices change different new 1.4.5 fields of one profile at the same time, the way
// the store does it (stampChange on every update), then meet in the 409 merge. Nothing either side
// did may be lost, whichever copy is newer.
import { describe, expect, it } from 'vite-plus/test'
import { stampChange, mergeStates } from './sync-merge.ts'
import { withRecovery, recoverySessionsOf } from './recovery-sessions.ts'
import { withForm } from './daily-form.ts'
import type { RecoverySessions,DayForms } from './domain-types.ts'

const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o))
// What the store does on update(): copy, change, stamp.
function edit(S: AppState, fn: (draft: AppState) => void, wall?: number) {
  const next = clone(S)
  fn(next)
  next._ts = stampChange(S, next, wall)
  return next
}

const base = (): import('./domain-types.ts').AppState => ({
  _ts: 1000,
  unit: 'kg' as const,
  routines: [{ id: 'r1', name: 'Push', ex: [{ id: '0025', sets: 3, reps: 8 }], _ts: 900 }],
  workouts: [{ id: 'w1', d: '2026-11-01', start: 1, end: 2, entries: [] as import('./domain-types.ts').WorkoutEntry[], _ts: 900 }],
  measurements: [],
  bodyweight: [] as import('./domain-types.ts').BodyweightDay[],
  customEx: [] as import('./domain-types.ts').CustomExercise[],
  equipProfiles: [{ id: 'g1', name: 'Gym', equip: ['barbell'], _ts: 900 } as unknown as import('./domain-types.ts').EquipProfile],
  dayForm: {},
  recoverySessions: {},
  activities: {},
  gymNotes: {},
  journalFolders: {},
  exGym: {},
  sessionTargets: {},
  exMedia: {},
})

describe('two devices, new 1.4.5 fields, one merge', () => {
  for (const order of ['phone newer', 'laptop newer']) {
    it(`keeps both sides' changes (${order})`, () => {
      const S = base()
      const phone = edit(
        S,
        (s) => {
          requiredTestValue(s.dayForm)['2026-11-06'] = { sleep: 2, energy: 3, _ts: 1 }
          requiredTestValue(s.recoverySessions).rs1 = { d: '2026-11-05', kind: 'sauna', min: 20, _ts: 1 }
          requiredTestValue(s.activities).a1 = Object.assign({ d: '2026-11-05', sport: 'run' as const, min: 42, _ts: 1 }, { src: 'manual' })
          requiredTestValue(s.measurements).push(Object.assign({ d: '2026-11-06', t: 1 }, { bp: { sys: 121, dia: 79 }, pulse: 60 }))
          requiredTestValue(s.routines)[0].fav = true
          requiredTestValue(s.routines)[0].ex[0].tempo = '3-1-1-0'
          s.heightCm = 181
          s.deloadCycle = { every: 5, from: '2026-11-02' }
        },
        order === 'phone newer' ? 5000 : 3000,
      )
      const laptop = edit(
        S,
        (s) => {
          requiredTestValue(s.gymNotes).n1 = Object.assign({ text: 'seat 4', _ts: 1 }, { gymId: 'g1', exId: '0025' })
          requiredTestValue(s.journalFolders).f1 = Object.assign({ name: 'Knee', _ts: 1 }, { q: { kind: 'set' } })
          requiredTestValue(s.exGym)['0025'] = { split: true, brands: { g1: 'Life Fitness' }, _ts: 1 }
          requiredTestValue(s.sessionTargets)['2026-11-07|r1'] = Object.assign({ _ts: 1 }, { rows: [{ ex: '0025', w: 60, r: 8 }] })
          requiredTestValue(s.equipProfiles)[0].kit = ['sandbag']
          requiredTestValue(s.workouts).push(Object.assign({ id: 'w2', d: '2026-11-06', start: 3, end: 4, entries: [], _ts: 1 }, { recovery: false }))
          Object.assign(s, { streakExcuse: { max: 4 } })
          requiredTestValue(s.activities).a2 = Object.assign({ d: '2026-11-04', sport: 'football' as const, min: 90, _ts: 1 }, { src: 'hc' })
          s.activityStreak = true
        },
        order === 'phone newer' ? 3000 : 5000,
      )
      for (const [a, b] of [
        [phone, laptop],
        [laptop, phone],
      ]) {
        const m = mergeStates(a, b)
        expect(requiredTestValue(m.dayForm)['2026-11-06'].sleep).toBe(2)
        expect(requiredTestValue(m.recoverySessions).rs1.kind).toBe('sauna')
        expect(requiredTestValue(m.measurements).find((e) => e.d === '2026-11-06')).toHaveProperty('bp', { sys: 121, dia: 79 })
        expect(requiredTestValue(m.routines)[0].fav).toBe(true)
        expect(requiredTestValue(m.routines)[0].ex[0].tempo).toBe('3-1-1-0')
        expect(m.heightCm).toBe(181)
        expect(m.deloadCycle).toEqual({ every: 5, from: '2026-11-02' })
        expect(requiredTestValue(m.gymNotes).n1.text).toBe('seat 4')
        expect(requiredTestValue(m.journalFolders).f1.name).toBe('Knee')
        expect(requiredTestValue(requiredTestValue(m.exGym)['0025'].brands).g1).toBe('Life Fitness')
        expect(requiredTestValue(m.sessionTargets)['2026-11-07|r1']).toHaveProperty('rows.0.w', 60)
        expect(requiredTestValue(m.equipProfiles)[0].kit).toEqual(['sandbag'])
        expect(
          requiredTestValue(m.workouts).map((w) => w.id).sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)),
        ).toEqual(['w1', 'w2'])
        expect(m.streakExcuse).toEqual({ max: 4 })
        expect(requiredTestValue(m.activities).a1.sport).toBe('run')
        expect(requiredTestValue(m.activities).a2.sport).toBe('football')
        expect(m.activityStreak).toBe(true)
      }
    })
  }

  it('a recovery session or a check-in deleted on one device stays deleted', () => {
    const S = edit(
      base(),
      (s) => {
        requiredTestValue(s.recoverySessions).rs1 = { d: '2026-11-05', kind: 'sauna', min: 20, _ts: 1 }
        requiredTestValue(s.dayForm)['2026-11-06'] = { sleep: 2, _ts: 1 }
      },
      2000,
    )
    // The way the app clears them: a stamped empty entry (RecoverySheet, the check-in sheet).
    const phone = edit(
      S,
      (s) => {
        s.recoverySessions = withRecovery(s.recoverySessions, 'rs1', null)
        s.dayForm = withForm(s.dayForm, '2026-11-06', {})
      },
      4000,
    )
    const laptop = edit(
      S,
      (s) => {
        requiredTestValue(s.gymNotes).n1 = { text: 'x', _ts: 1 }
      },
      3000,
    )
    for (const [a, b] of [
      [phone, laptop],
      [laptop, phone],
    ]) {
      const m = mergeStates(a, b)
      expect(recoverySessionsOf(m)).toEqual([])
      expect(requiredTestValue(m.dayForm)['2026-11-06'].sleep).toBeUndefined()
      expect(requiredTestValue(m.gymNotes).n1.text).toBe('x')
    }
  })
})
