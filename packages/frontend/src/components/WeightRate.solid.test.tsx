/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// #759 in Solid (migration-plan.md, D5a): the weekly rate on the body-weight card, drawn as the React
// one draws it, and the sheet that sets its corridor (moved here from WeightRate.test.tsx).
import { createElement } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { isoOf } from '../lib/format.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { $, must } from '../test-dom.test-util.ts'
import { interact, mountRoot, type Renderable, type TestRoot } from '../test-mount.ts'
import { loadSolidSheets, rateGoalSheet } from './sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './sheets/top-sheet.test-util.ts'
import ReactWeightRate from './WeightRate.tsx'
import WeightRate from './WeightRate.solid.tsx'

const mounted: TestRoot[] = []
const render = (view: Renderable) => {
  const host = document.createElement('div')
  const root = mountRoot(host)
  mounted.push(root)
  document.body.appendChild(host)
  interact(() => root.render(view))
  return host
}
// Losing 0.1 kg a day, weighed every other day for three weeks: -0.7 kg a week, about -0.85 %.
const day = (i: number) => {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() - i)
  return isoOf(d)
}
const cut = Array.from({ length: 11 }, (_, k) => ({
  d: day(20 - 2 * k),
  w: Math.round((84 - 0.2 * k) * 10) / 10,
  t: 1,
}))
const install = (patch: Partial<ProfileState> = {}) =>
  useStore.setState({ S: { ...structuredClone(DEF), unit: 'kg', bodyweight: cut, ...patch }, user: null })
function Card() {
  const S = useStore.select((s) => s.S)
  return <WeightRate S={S()} />
}
const tap = (host: ParentNode, text: string) => interact(() => must(buttonIn(host, text), text).click())
const field = (host: ParentNode, label: string) => $<HTMLInputElement>(host, `input[aria-label="${label}"]`)

beforeAll(() => loadSolidSheets())
beforeEach(() => {
  useUI.setState({ sheets: [], toast: vi.fn() })
  install()
})
afterEach(() => {
  unmountAll(mounted)
  document.body.replaceChildren()
})

describe('weekly rate on the body-weight card (Solid)', () => {
  it.each<[string, Partial<ProfileState>]>([
    ['the trend alone', {}],
    ['on pace', { rateGoal: { dir: 'lose', by: '%', lo: 0.5, hi: 1 } }],
    ['too fast', { rateGoal: { dir: 'lose', by: 'w', lo: 0.25, hi: 0.5 } }],
    ['too slow', { rateGoal: { dir: 'gain', by: '%', lo: 0.25, hi: 0.5 } }],
    [
      'a corridor and too few weigh-ins',
      { bodyweight: cut.slice(0, 3), rateGoal: { dir: 'hold', by: '%', lo: 0, hi: 1 } },
    ],
    ['nothing at all', { bodyweight: cut.slice(0, 3) }],
  ])('says what the React card says: %s', (_name, patch) => {
    install(patch)
    const solid = render(() => <Card />)
    const react = render(createElement(ReactWeightRate, { S: useStore.getState().S }))
    expect(solid.textContent).toBe(react.textContent)
    expect(solid.querySelector('button')?.className).toBe(react.querySelector('button')?.className)
    expect(solid.querySelector('button')?.getAttribute('aria-label')).toBe(
      react.querySelector('button')?.getAttribute('aria-label'),
    )
    expect(solid.querySelector('b')?.style.color).toBe(react.querySelector('b')?.style.color)
  })

  it('sets a corridor from the sheet, and removes it again', () => {
    const host = render(() => <Card />)
    expect($(host, '.bw-rate').textContent).toMatch(/Trend -0\.7 kg a week \(-0\.8\d %\)/)
    interact(() => $(host, '.bw-rate').click())
    const sheet = mountTopSheet(mounted)
    tap(sheet, 'Gain')
    tap(sheet, 'kg')
    interact(() => typeInto(field(sheet, 'From'), '0.1'))
    interact(() => typeInto(field(sheet, 'To'), '0.25'))
    expect(sheet.textContent).toContain('Gain 0.1 to 0.25 kg a week. A cut is often')
    tap(sheet, 'Save')
    expect(useStore.getState().S.rateGoal).toEqual({ dir: 'gain', by: 'w', lo: 0.1, hi: 0.25 })
    expect(useUI.getState().sheets).toHaveLength(0)
    expect($(host, '.bw-rate b').textContent).toBe('Slower than planned')

    rateGoalSheet()
    const again = mountTopSheet(mounted)
    expect(field(again, 'From').value).toBe('0.1')
    tap(again, 'Remove range')
    expect(useStore.getState().S.rateGoal).toBeNull()
  })

  it('a hold keeps within plus or minus one number', () => {
    rateGoalSheet()
    const sheet = mountTopSheet(mounted)
    tap(sheet, 'Hold')
    interact(() => typeInto(field(sheet, 'Within ±'), '0.25'))
    tap(sheet, 'Save')
    expect(useStore.getState().S.rateGoal).toEqual({ dir: 'hold', by: '%', lo: 0, hi: 0.25 })
  })
})
