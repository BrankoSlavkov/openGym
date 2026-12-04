/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// #759 in Solid (migration-plan.md, D5a): the weekly rate on the body-weight card, the corridor it
// is held against, and the sheet that sets it.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { isoOf } from '../lib/format.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { $, must } from '../test-dom.test-util.ts'
import { interact, mountRoot, type Renderable, type TestRoot } from '../test-mount.ts'
import { loadSolidSheets, rateGoalSheet } from './sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './sheets/top-sheet.test-util.ts'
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
  it('shows the trend in the profile unit and in percent', () => {
    expect(
      $(
        render(() => <Card />),
        '.bw-rate',
      ).textContent,
    ).toMatch(/Trend -0\.7 kg a week \(-0\.8\d %\)/)
    install({ unit: 'lb', bodyweight: cut.map((b) => ({ ...b, w: Math.round(b.w * 22.046) / 10 })) })
    expect(
      $(
        render(() => <Card />),
        '.bw-rate',
      ).textContent,
    ).toMatch(/Trend -1\.5\d? lb a week/)
  })

  it('stays out of the way with too few weigh-ins, unless there is a corridor', () => {
    install({ bodyweight: cut.slice(0, 3) })
    expect(render(() => <Card />).querySelector('.bw-rate')).toBeNull()
    install({ bodyweight: cut.slice(0, 3), rateGoal: { dir: 'hold', by: '%', lo: 0, hi: 1 } })
    expect(render(() => <Card />).querySelector('.bw-rate')).not.toBeNull()
  })

  it.each<[string, ProfileState['rateGoal']]>([
    ['On pace', { dir: 'lose', by: '%', lo: 0.5, hi: 1 }],
    ['Losing faster than planned', { dir: 'lose', by: 'w', lo: 0.25, hi: 0.5 }],
    ['Slower than planned', { dir: 'gain', by: '%', lo: 0.25, hi: 0.5 }],
  ])('says whether it is on pace: %s', (text, rateGoal) => {
    install({ rateGoal })
    const status = $(
      render(() => <Card />),
      '.bw-rate b',
    )
    expect(status.textContent).toBe(text)
    expect(status.style.color).not.toBe('')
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
