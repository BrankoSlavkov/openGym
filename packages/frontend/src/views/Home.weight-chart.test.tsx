import { legacyProfileFixture } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Issue #632 companion: the Home weight card draws the same bodyweight entries and must place
// them by their own date too — the change stamp `t` (fresh for a whole imported history) is not
// the day they were weighed.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, type Root } from 'react-dom/client'
import { useStore } from '../store/useStore.ts'
import Home from './Home.tsx'

const mocks = vi.hoisted(() => ({ charts: [] as import('../components/LineChart.tsx').LineChartProps[] }))
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => vi.fn() }))
vi.mock('../sheets.tsx', () => ({
  starterPlanSheet: vi.fn(),
  bwSheet: vi.fn(),
  goalSheet: vi.fn(),
  dayOverrideSheet: vi.fn(),
  calendarSheet: vi.fn(),
  startFlow: vi.fn(),
  bwDeltaColor: () => '',
  weighInsSheet: vi.fn(),
}))
vi.mock('../components/LineChart.tsx', () => ({
  default: (props: import('../components/LineChart.tsx').LineChartProps) => {
    mocks.charts.push(props)
    return null
  },
}))

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  mocks.charts = []
})

const noonOf = (d: string) => new Date(d + 'T12:00:00').getTime()
const mountWith = (bodyweight: { d: string; w: number; t: number }[]) => {
  useStore.setState((s) => ({
    S: legacyProfileFixture({ ...requiredTestValue(s.S), routines: [], workouts: [], bodyweight, dayPlan: {}, week: {}, active: null, showWeightCard: true }),
    user: null,
  }))
  void act(() => root.render(<Home />))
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
    const chart = mocks.charts.find((c) => c.h === 130) // the weight card's chart
    expect(requiredTestValue(requiredTestValue(chart).points).map((p) => p.t)).toEqual(imported.map((b) => noonOf(b.d)))
    expect(requiredTestValue(requiredTestValue(chart).points).map((p) => p.y)).toEqual([90, 89, 76.3])
    expect(requiredTestValue(requiredTestValue(chart).points).map((p) => p.d)).toEqual(imported.map((b) => b.d))
  })
})
