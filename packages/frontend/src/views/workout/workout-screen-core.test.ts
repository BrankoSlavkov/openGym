// @vitest-environment happy-dom
import { describe, expect, it } from 'vite-plus/test'
import type { ActiveSession, AppState } from '../../lib/domain-types.ts'
import { DEF } from '../../store/useStore.ts'
import {
  clampCur,
  finishLine,
  hasOpenWorkSet,
  screenView,
  sessionWeight,
  supersetTitle,
} from './workout-screen-core.ts'

const session = (entries: ActiveSession['entries'], over: Partial<ActiveSession> = {}): ActiveSession => ({
  id: 'w',
  d: '2026-12-03',
  start: 0,
  routineId: null,
  name: 'Test',
  bw: null,
  cur: 0,
  entries,
  ...over,
})
const lift = (id: string, done: boolean[], over: Partial<ActiveSession['entries'][number]> = {}) => ({
  id,
  target: { mode: 'reps' as const, sets: done.length, reps: 5, weight: 60 },
  sets: done.map((d) => ({ w: 60, r: 5, done: d })),
  ...over,
})

describe('screenView', () => {
  it("takes the session's layout over the profile's", () => {
    expect(screenView({ workoutView: 'focus' }, { workoutView: 'list' })).toEqual({
      view: 'focus',
      listMode: false,
      focusMode: true,
      dense: false,
    })
  })
  it('compact is a dense list, and anything unknown reads as cards', () => {
    expect(screenView({}, { workoutView: 'compact' })).toMatchObject({ listMode: true, dense: true })
    expect(screenView({}, { workoutView: 'grid' as AppState['workoutView'] }).view).toBe('cards')
    expect(screenView({}, {}).view).toBe('cards')
  })
})

describe('clampCur', () => {
  it('keeps the marker on an entry that exists', () => {
    const entries = [lift('0043', [false]), lift('0025', [false])]
    expect(clampCur({ cur: 1, entries })).toBe(1)
    expect(clampCur({ cur: 7, entries })).toBe(1)
    expect(clampCur({ cur: -2, entries })).toBe(0)
    expect(clampCur({ cur: 0.5, entries })).toBe(0)
    expect(clampCur({ cur: 3, entries: [] })).toBe(0)
  })
})

describe('supersetTitle', () => {
  it('names a plain superset', () => {
    const entries = [lift('0043', [false], { sg: 'g' }), lift('0025', [false], { sg: 'g' })]
    expect(supersetTitle(entries, [0, 1])).toBe('Superset · do these back-to-back, rest when done')
  })
})

describe('sessionWeight', () => {
  it('shows the volume from the first second when there is something to weigh', () => {
    const S = structuredClone(DEF) as AppState
    expect(sessionWeight(session([lift('0043', [false])]), S)).toEqual({ vol: 0, weighable: true })
    expect(sessionWeight(session([lift('0043', [true])]), S).vol).toBe(300)
  })
  it('has nothing to weigh for holds alone', () => {
    const S = structuredClone(DEF) as AppState
    const hold = { id: '1001', target: { mode: 'time' as const, sets: 1, sec: 20 }, sets: [{ sec: 20, done: false }] }
    expect(sessionWeight(session([hold]), S)).toEqual({ vol: 0, weighable: false })
  })
})

describe('finishLine', () => {
  it('counts finished exercises until all are done', () => {
    expect(finishLine({ entries: [lift('0043', [true]), lift('0025', [false])] }, false)).toEqual({
      allDone: false,
      label: 'Finish workout early · 1/2 exercises',
    })
    expect(finishLine({ entries: [lift('0043', [true])] }, false)).toEqual({ allDone: true, label: 'Finish workout' })
  })
  it('saves when editing, and an empty session is never all done', () => {
    expect(finishLine({ entries: [] }, true)).toEqual({ allDone: false, label: 'Save changes' })
  })
})

describe('hasOpenWorkSet', () => {
  it('ignores warm-ups and done sets', () => {
    expect(
      hasOpenWorkSet([
        { w: 20, r: 5, done: false, warmup: true },
        { w: 60, r: 5, done: true },
      ]),
    ).toBe(false)
    expect(hasOpenWorkSet([{ w: 60, r: 5, done: false }])).toBe(true)
    expect(hasOpenWorkSet(undefined)).toBe(false)
  })
})
