import { describe, it, expect } from 'vitest'
import { todaySessions } from './today-sessions.js'

const iso = '2026-11-05' // a Thursday
const wd = new Date(iso + 'T12:00:00').getDay()
const r = id => ({ id, name: id.toUpperCase(), ex: [{ id: 'squat' }] })
const base = over => ({ routines: [r('a'), r('b'), r('c')], week: {}, dayPlan: {}, workouts: [], queue: null, ...over })
const w = (id, rid) => ({ id, d: iso, start: 1, routineIds: rid ? [rid] : [], name: rid || 'Freestyle' })

describe('todaySessions', () => {
  it('a combined weekday is one session to start', () => {
    expect(todaySessions(base({ week: { [wd]: ['a', 'b'] } }), iso).todo).toEqual([['a', 'b']])
  })

  it('a date planned with several routines is that many sessions', () => {
    expect(todaySessions(base({ dayPlan: { [iso]: ['a', 'b'] } }), iso).todo).toEqual([['a'], ['b']])
  })

  it('a finished session is not offered again, the other one still is', () => {
    const s = todaySessions(base({ dayPlan: { [iso]: ['a', 'b'] }, workouts: [w('w1', 'a')] }), iso)
    expect(s.todo).toEqual([['b']])
    expect(s.done.map(x => x.id)).toEqual(['w1'])
  })

  it('both finished: nothing left, both logged sessions listed in order', () => {
    const s = todaySessions(base({ dayPlan: { [iso]: ['a', 'b'] }, workouts: [w('w1', 'a'), w('w2', 'b'), { ...w('x', 'a'), d: '2026-11-04' }] }), iso)
    expect(s.todo).toEqual([])
    expect(s.done.map(x => x.id)).toEqual(['w1', 'w2'])
  })

  it('half of a combined weekday done leaves only the other half', () => {
    expect(todaySessions(base({ week: { [wd]: ['a', 'b'] }, workouts: [w('w1', 'a')] }), iso).todo).toEqual([['b']])
  })

  it('a freestyle session leaves the plan offered', () => {
    expect(todaySessions(base({ dayPlan: { [iso]: 'c' }, workouts: [w('w1', null)] }), iso).todo).toEqual([['c']])
  })

  it('a planned list skips routines that no longer exist', () => {
    expect(todaySessions(base({ dayPlan: { [iso]: ['gone', 'b'] } }), iso).todo).toEqual([['b']])
  })
})
