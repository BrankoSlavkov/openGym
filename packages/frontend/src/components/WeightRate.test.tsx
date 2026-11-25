import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// #759: the weekly rate on the body-weight card, and the corridor it is held against.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { isoOf } from '../lib/format.ts'
import WeightRate, { rateGoalSheet } from './WeightRate.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mounted: [TestRoot, HTMLDivElement][] = []
function render(node: React.ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push([root, host])
  interact(() => root.render(node))
  return host
}
const topSheet = () => {
  const sheet = useUI.getState().sheets.at(-1)
  return render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id)))
}
const button = (host: HTMLDivElement, text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const type = (input: HTMLInputElement|null, value: string) =>
  interact(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value')).set).call(input, value)
    requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
  })

// Losing 0.1 kg a day, weighed every other day for three weeks: -0.7 kg a week, about -0.85 %.
// Counted in calendar days from today's local noon: stepping back 24 h from just after midnight
// lands on the day before once a daylight-saving change is in the window (failed on 2026-10-28).
const days = (i: number) => {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() - i)
  return isoOf(d)
}
const cut = Array.from({ length: 11 }, (_, k) => ({
  d: days(20 - 2 * k),
  w: Math.round((84 - 0.2 * k) * 10) / 10,
  t: 1,
}))
const install = (patch: Partial<ProfileState> = {}) =>
  useStore.setState({ S: { ...structuredClone(DEF), unit: 'kg', bodyweight: cut, ...patch }, user: null })
const Card = () => {
  const S = useStore((s) => s.S)
  return <WeightRate S={S} />
}

beforeEach(() => {
  useUI.setState({ sheets: [], toast: vi.fn() })
  install({})
})
afterEach(() => {
  interact(() =>
    mounted.splice(0).forEach(([root, host]) => {
      root.unmount()
      host.remove()
    }),
  )
})

describe('weekly rate on the body-weight card', () => {
  it('shows the trend in the profile unit and in percent', () => {
    const host = render(<Card />)
    expect($(host, '.bw-rate').textContent).toMatch(/Trend -0\.7 kg a week \(-0\.8\d %\)/)
  })

  it('stays out of the way with too few weigh-ins and no corridor', () => {
    install({ bodyweight: cut.slice(0, 3) })
    expect(render(<Card />).querySelector<HTMLElement>('.bw-rate')).toBeNull()
  })

  it('says whether a cut is on pace', () => {
    install({ rateGoal: { dir: 'lose', by: '%', lo: 0.5, hi: 1 } })
    expect(requiredTestValue(render(<Card />).querySelector<HTMLElement>('.bw-rate b')).textContent).toBe('On pace')
    install({ rateGoal: { dir: 'lose', by: 'w', lo: 0.25, hi: 0.5 } })
    expect(requiredTestValue(render(<Card />).querySelector<HTMLElement>('.bw-rate b')).textContent).toBe('Losing faster than planned')
    install({ rateGoal: { dir: 'gain', by: '%', lo: 0.25, hi: 0.5 } })
    expect(requiredTestValue(render(<Card />).querySelector<HTMLElement>('.bw-rate b')).textContent).toBe('Slower than planned')
  })

  it('in pounds, says pounds', () => {
    install({ unit: 'lb', bodyweight: cut.map((b) => ({ ...b, w: Math.round(b.w * 22.046) / 10 })) })
    expect(requiredTestValue(render(<Card />).querySelector<HTMLElement>('.bw-rate')).textContent).toMatch(/Trend -1\.5\d? lb a week/)
  })

  it('sets a corridor from the sheet, and removes it again', () => {
    const host = render(<Card />)
    void interact(() => $(host, '.bw-rate').click())
    const sheet = topSheet()
    void interact(() => requiredTestValue(button(sheet, 'Gain')).click())
    void interact(() => requiredTestValue(button(sheet, 'kg')).click())
    type(sheet.querySelector<HTMLInputElement>('input[aria-label="From"]'), '0.1')
    type(sheet.querySelector<HTMLInputElement>('input[aria-label="To"]'), '0.25')
    void interact(() => requiredTestValue(button(sheet, 'Save')).click())
    expect(useStore.getState().S.rateGoal).toEqual({ dir: 'gain', by: 'w', lo: 0.1, hi: 0.25 })
    expect($(host, '.bw-rate b').textContent).toBe('Slower than planned')

    rateGoalSheet()
    const again = topSheet()
    expect($<HTMLInputElement>(again, 'input[aria-label="From"]').value).toBe('0.1')
    void interact(() => requiredTestValue(button(again, 'Remove range')).click())
    expect(useStore.getState().S.rateGoal).toBeNull()
  })

  it('a hold keeps within plus or minus one number', () => {
    rateGoalSheet()
    const sheet = topSheet()
    void interact(() => requiredTestValue(button(sheet, 'Hold')).click())
    type(sheet.querySelector<HTMLInputElement>('input[aria-label="Within ±"]'), '0.25')
    void interact(() => requiredTestValue(button(sheet, 'Save')).click())
    expect(useStore.getState().S.rateGoal).toEqual({ dir: 'hold', by: '%', lo: 0, hi: 0.25 })
  })
})
