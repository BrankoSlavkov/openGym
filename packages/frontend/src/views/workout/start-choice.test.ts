// @vitest-environment happy-dom
import { describe, expect, it } from 'vite-plus/test'
import { DEF } from '../../store/useStore.ts'
import type { ProfileState } from './store-types.ts'
import { startChoice } from './start-choice.ts'

const THURSDAY = '2026-12-03'
const routine = (id: string, name: string) => ({ id, name, exercises: [] })

function profile(over: Partial<ProfileState> = {}): ProfileState {
  return {
    ...structuredClone(DEF),
    routines: [routine('a', 'Push'), routine('b', 'Pull'), routine('c', 'Legs')],
    ...over,
  } as ProfileState
}

describe('startChoice', () => {
  it("offers the weekday's routines as today's plan and the rest as others", () => {
    const S = profile({ week: { 4: ['a', 'b'] } } as Partial<ProfileState>)
    const c = startChoice(S, THURSDAY)
    expect(c.todayIds).toEqual(['a', 'b'])
    expect(c.todayName).toBe('Push + Pull')
    expect(c.todayOvr).toBe(false)
    expect(c.others.map((r) => r.id)).toEqual(['c'])
  })

  it('a day moved to another routine is an override', () => {
    const S = profile({ week: { 4: ['a'] }, dayPlan: { [THURSDAY]: 'c' } } as Partial<ProfileState>)
    const c = startChoice(S, THURSDAY)
    expect(c.todayIds).toEqual(['c'])
    expect(c.todayOvr).toBe(true)
    expect(c.others.map((r) => r.id)).toEqual(['a', 'b'])
  })

  it('a rest day offers everything as others', () => {
    const S = profile({ dayPlan: { [THURSDAY]: 'rest' } } as Partial<ProfileState>)
    const c = startChoice(S, THURSDAY)
    expect(c.todayIds).toEqual([])
    expect(c.todayName).toBe('')
    expect(c.others).toHaveLength(3)
  })
})
