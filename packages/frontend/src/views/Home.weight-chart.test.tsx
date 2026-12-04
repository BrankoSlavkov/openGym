import { legacyProfileFixture } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Issue #632 companion: the Home weight card draws the same bodyweight entries and must place
// them by their own date too — the change stamp `t` (fresh for a whole imported history) is not
// the day they were weighed.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../store/useStore.ts'
import Home from './Home.tsx'
import { setNav } from '../lib/nav.ts'
import { $ } from '../test-dom.test-util.ts'
import { fmtDate } from '../lib/format.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

vi.mock('../sheets.ts', () => ({
  starterPlanSheet: vi.fn(),
  bwSheet: vi.fn(),
  goalSheet: vi.fn(),
  dayOverrideSheet: vi.fn(),
  calendarSheet: vi.fn(),
  startFlow: vi.fn(),
  bwDeltaColor: () => '',
  weighInsSheet: vi.fn(),
}))

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  setNav(vi.fn())
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

const noonOf = (d: string) => new Date(d + 'T12:00:00').getTime()
const mountWith = (bodyweight: { d: string; w: number; t: number }[]) => {
  useStore.setState((s) => ({
    S: legacyProfileFixture({
      ...requiredTestValue(s.S),
      routines: [],
      workouts: [],
      bodyweight,
      dayPlan: {},
      week: {},
      active: null,
      showWeightCard: true,
    }),
    user: null,
  }))
  void interact(() => root.render(() => <Home />))
}

describe('Home body-weight card points', () => {
  it('places imported weigh-ins on their own days, not on the import moment', () => {
    const stamp = Date.now() // what the store's stampChange leaves on a fresh import
    const imported = [
      { d: '2021-01-05', w: 90, t: stamp },
      { d: '2021-06-05', w: 89, t: stamp },
      { d: '2022-12-01', w: 76.3, t: stamp },
    ]
    mountWith(imported)
    const chart = $(host, '.chart-i svg[viewBox="0 0 340 130"]') // the weight card's chart
    const xs = requiredTestValue($(chart, 'polyline').getAttribute('points'))
      .split(' ')
      .map((xy) => Number(xy.split(',')[0]))
    expect(xs).toHaveLength(3)
    // spaced along the axis by their days
    const [a, b, c] = imported.map((w) => noonOf(w.d)) as [number, number, number]
    const [xa, xb, xc] = xs as [number, number, number]
    expect((xb - xa) / (xc - xa)).toBeCloseTo((b - a) / (c - a), 2)
    // and each one says its own day and weight
    const tips = xs.map((clientX) => {
      interact(() => chart.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX })))
      return $(host, '.ctip').textContent
    })
    // (the second and third add their running average as a note)
    expect(tips.map((tip) => tip?.split(' · ').slice(0, 2))).toEqual(
      imported.map((w) => [fmtDate(w.d, true, true), `${w.w} kg`]),
    )
  })
})
