import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Strength level per lift: the exercise-details block, the Stats card, hidden without a weigh-in,
// and the sex the levels read (the About you sheet is Solid: StrengthLevel.solid.test.tsx).
import React from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { StrengthLevelBlock, StrengthLevelsCard } from './StrengthLevel.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const BENCH = '0025'
const mounted: TestRoot[] = []
const render = (el: React.ReactNode) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(el))
  return host
}
const seed = (extra: Partial<ProfileState> = {}) =>
  useStore.setState({
    S: {
      ...structuredClone(DEF),
      bodyweight: [{ d: '2026-10-01', w: 80 }],
      workouts: [
        {
          id: 'w',
          d: '2026-10-02',
          start: 1,
          entries: [{ id: BENCH, target: { mode: 'reps' }, sets: [{ w: 100, r: 1, done: true }] }],
        },
      ],
      ...extra,
    },
    user: null,
  })
beforeEach(() => {
  seed()
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })
})

describe('strength level per lift', () => {
  it('shows the level, the ratio and the next step, with the men’s-table hint until sex is set', () => {
    const host = render(<StrengthLevelBlock exId={BENCH} />)
    expect($(host, '.slevel-name').textContent).toBe('Intermediate lifter')
    expect(host.textContent).toContain('1.25 × body weight')
    expect(host.textContent).toContain('Advanced lifter from an estimated 1RM of 120 kg')
    expect(host.querySelectorAll<HTMLElement>('.slevel-bar .on')).toHaveLength(3)
    expect(host.textContent).toContain('Using the men’s table')
  })
  it('is hidden without a weigh-in, and for a lift with no standard', () => {
    seed({ bodyweight: [] })
    expect(render(<StrengthLevelBlock exId={BENCH} />).textContent).toBe('')
    expect(render(<StrengthLevelsCard S={useStore.getState().S} />).textContent).toBe('')
    seed()
    expect(render(<StrengthLevelBlock exId="0001" />).textContent).toBe('')
  })
  it('the Stats card lists the lifts, and the levels read the sex set in About you', () => {
    expect(render(<StrengthLevelsCard S={useStore.getState().S} />).querySelectorAll<HTMLElement>('.slevel-row')).toHaveLength(1)
    seed({ sex: 'female' })
    expect($(render(<StrengthLevelBlock exId={BENCH} />), '.slevel-name').textContent).toBe('Advanced lifter')
  })

  it('the Stats card names the lift in full and in title case, the level and ratio on the same line', () => {
    const row = render(<StrengthLevelsCard S={useStore.getState().S} />).querySelector<HTMLElement>('.slevel-row')
    expect($(requiredTestValue(row), '.slevel-ex').textContent).toBe('Barbell Bench Press')
    expect($(requiredTestValue(row), '.slevel-meta').textContent).toBe('Intermediate lifter · 1.25×')
    // the whole line in words for a screen reader, the ratio said as a ratio of body weight
    expect(requiredTestValue(row).getAttribute('aria-label')).toBe('Barbell Bench Press: Intermediate lifter, 1.25 × body weight')
  })
})
