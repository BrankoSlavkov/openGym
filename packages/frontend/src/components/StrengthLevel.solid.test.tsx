/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Strength level per lift in Solid (migration-plan.md, D5a): the exercise-details block and the Stats
// card, as the React ones draw them, and the About you sheet the levels read (moved here from
// StrengthLevel.test.tsx).
import { createElement } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { $, $$, must } from '../test-dom.test-util.ts'
import { interact, mountRoot, type Renderable, type TestRoot } from '../test-mount.ts'
import { svgShape } from './chart-parity.test-util.ts'
import { loadSolidSheets } from './sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'
import * as ReactLevel from './StrengthLevel.tsx'
import { StrengthLevelBlock, StrengthLevelsCard } from './StrengthLevel.solid.tsx'

const BENCH = '0025'
const mounted: TestRoot[] = []
const render = (view: Renderable) => {
  const host = document.createElement('div')
  const root = mountRoot(host)
  mounted.push(root)
  document.body.appendChild(host)
  interact(() => root.render(view))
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
const block = () => render(() => <StrengthLevelBlock exId={BENCH} />)

beforeAll(() => loadSolidSheets())
beforeEach(() => {
  useUI.setState({ sheets: [] })
  seed()
})
afterEach(() => {
  unmountAll(mounted)
  document.body.replaceChildren()
})

describe('strength level per lift (Solid)', () => {
  it.each<[string, Partial<ProfileState>]>([
    ['sex not set', {}],
    ['sex set', { sex: 'female' }],
  ])('draws the block React draws: %s', (_name, patch) => {
    seed(patch)
    const host = block()
    expect(svgShape(host)).toEqual(svgShape(render(createElement(ReactLevel.StrengthLevelBlock, { exId: BENCH }))))
    expect($$(host, '.slevel-bar span')).toHaveLength(5)
    expect(host.textContent).toContain('1.25 × body weight')
  })

  it('is hidden without a weigh-in, for a lift with no standard, and with the module off', () => {
    seed({ bodyweight: [] })
    expect(block().textContent).toBe('')
    expect(render(() => <StrengthLevelsCard S={useStore.getState().S} />).textContent).toBe('')
    seed()
    expect(render(() => <StrengthLevelBlock exId="0001" />).textContent).toBe('')
  })

  it('the Stats card names the lift in full, the level and ratio on the same line', () => {
    const S = useStore.getState().S
    const host = render(() => <StrengthLevelsCard S={S} />)
    const react = render(createElement(ReactLevel.StrengthLevelsCard, { S }))
    expect(host.textContent).toBe(react.textContent)
    const row = $(host, '.slevel-row')
    expect(row.getAttribute('aria-label')).toBe('Barbell Bench Press: Intermediate lifter, 1.25 × body weight')
    expect($(row, '.slevel-meta').textContent).toBe('Intermediate lifter · 1.25×')
  })

  it('About you sets the sex, and the block on screen follows', () => {
    const host = block()
    expect($(host, '.slevel-name').textContent).toBe('Intermediate lifter')
    interact(() => must(buttonIn(host, 'About you')).click())
    const sheet = mountTopSheet(mounted)
    interact(() => must(buttonIn(sheet, 'Female')).click())
    expect(useStore.getState().S.sex).toBe('female')
    expect($(host, '.slevel-name').textContent).toBe('Advanced lifter')
  })

  it('About you: the unset year reads as a suggestion, its hint on one line, the sex choice named', () => {
    ReactLevel.aboutYouSheet()
    const host = mountTopSheet(mounted)
    expect(host.querySelector('.stp.unset')).not.toBeNull()
    expect($(host, '.about-hint').textContent).toBe('Not set')
    const seg = $(host, '.seg')
    expect(seg.getAttribute('role')).toBe('group')
    expect($(host, '#' + must(seg.getAttribute('aria-labelledby'))).textContent).toBe('Sex')
    interact(() => $(host, '[aria-label="Increase Year of birth"]').click())
    expect(useStore.getState().S.birthYear).toBe(new Date().getFullYear() - 29)
    expect(host.querySelector('.stp.unset')).toBeNull()
    interact(() => must(buttonIn(host, 'Clear')).click())
    expect(useStore.getState().S.birthYear).toBeUndefined()
  })
})
