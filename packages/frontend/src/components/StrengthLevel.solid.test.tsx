/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Strength level per lift in Solid (migration-plan.md, D5a): the exercise-details block and the Stats
// card, hidden without a weigh-in, and the About you sheet the levels read.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { $, $$, must } from '../test-dom.test-util.ts'
import { interact, mountRoot, type Renderable, type TestRoot } from '../test-mount.ts'
import { aboutYouSheet, loadSolidSheets } from './sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'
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
  it('shows the level, the ratio and the next step, with the men’s-table hint until sex is set', () => {
    const host = block()
    expect($(host, '.slevel-name').textContent).toBe('Intermediate lifter')
    expect(host.textContent).toContain('1.25 × body weight')
    expect(host.textContent).toContain('Advanced lifter from an estimated 1RM of 120 kg')
    expect($$(host, '.slevel-bar span')).toHaveLength(5)
    expect($$(host, '.slevel-bar .on')).toHaveLength(3)
    expect(host.textContent).toContain('Using the men’s table')
    seed({ sex: 'female' })
    const female = block()
    expect($(female, '.slevel-name').textContent).toBe('Advanced lifter')
    expect(female.textContent).toContain('Against published strength standards, worked out on this device.')
    expect(female.querySelector('.slevel-about')).toBeNull()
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
    expect($$(host, '.slevel-row')).toHaveLength(1)
    const row = $(host, '.slevel-row')
    expect($(row, '.slevel-ex').textContent).toBe('Barbell Bench Press')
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
    aboutYouSheet()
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
