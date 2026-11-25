import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Issue #632: a weigh-in's `t` is its change stamp, not its day. sync-merge's stampChange
// re-stamps it on every write, and an import writes a whole history at once, so 236 weigh-ins
// from 2021-2022 all end up carrying the import moment. The body-weight chart and the Weight 30d
// tile read that stamp as the time of the weigh-in: every imported point lands on today and the
// 30-day window counts them all (a 2021-2022 import shows up as a +13.7 kg month). The readers
// must place a weigh-in by its own date `d`, which the import leaves intact — verified end to
// end: parseBodyweight writes historical `t` values and the store's stampChange (useStore.ts)
// overwrites them at Date.now() on the save that follows mergeImport.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Stats from './Stats.tsx'
import { fmtNum } from '../lib/format.ts'

const mocks = vi.hoisted(() => ({ charts: [] as import('../components/LineChart.tsx').LineChartProps[], S: null as import('../lib/domain-types.ts').AppState | null }))
vi.mock('../store/useStore.ts', () => ({ useStore: <T,>(selector: (state: { S: typeof mocks.S }) => T) => selector({ S: mocks.S }) }))
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.tsx', () => ({
  bwSheet: () => {},
  goalSheet: () => {},
  calendarSheet: () => {},
  workoutDetailSheet: () => {},
  exerciseHistorySheet: () => {},
  weighInsSheet: () => {},
  WorkoutRow: () => null,
  bwDeltaColor: () => 'inherit',
}))
vi.mock('../components/LineChart.tsx', () => ({
  default: (props: import('../components/LineChart.tsx').LineChartProps) => {
    mocks.charts.push(props)
    return null
  },
}))
vi.mock('../components/Heatmap.tsx', () => ({ default: () => null }))
vi.mock('../components/BodyMap.tsx', () => ({ default: () => null, BodyMapLegend: () => null }))

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const noonOf = (d: string) => new Date(d + 'T12:00:00').getTime()
const ago = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)
const stamp = Date.now() // what stampChange leaves on every entry of a fresh import
// The tile renders the delta the way Stats does, so the expectation follows the formatter.
const deltaTile = (d: number) => (d > 0 ? '+' : '') + fmtNum(d) + ' kg'

// The import shape of issue #632: dates spread over 2021-2022, every `t` the import moment.
const imported = [
  { d: '2021-01-05', w: 90, t: stamp },
  { d: '2021-06-05', w: 89, t: stamp },
  { d: '2021-11-05', w: 88, t: stamp },
  { d: '2022-05-05', w: 87, t: stamp },
  { d: '2022-12-01', w: 76.3, t: stamp },
]
let root: import('react-dom/client').Root, host: HTMLElementTagNameMap['div']
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  mocks.charts = []
})

function mount(bodyweight: { d: string; w: number; t: number }[]) {
  mocks.S = {
    body: 'male',
    effort: 'none',
    unit: 'kg',
    targetW: null,
    bodyweight,
    routines: [],
    exWeights: {},
    workouts: [],
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() => root.render(<Stats />))
}
const tile = () => [...host.querySelectorAll<HTMLElement>('.tile')].find((c) => c.textContent.includes('Weight 30d'))

describe("Stats: body weight reads the weigh-in's own date", () => {
  it('counts nothing in Weight 30d when no weigh-in is dated in the last 30 days', () => {
    mount(imported)
    expect(requiredTestValue(requiredTestValue(tile()).querySelector<HTMLElement>('.v')).textContent).toBe('–')
  })

  it('counts only the weigh-ins dated inside the window, however they were stamped', () => {
    mount([...imported, { d: ago(5), w: 76.7, t: stamp }, { d: ago(0), w: 76.5, t: stamp }])
    expect(requiredTestValue(requiredTestValue(tile()).querySelector<HTMLElement>('.v')).textContent).toBe(deltaTile(76.5 - 76.7))
  })

  it('a weigh-in corrected today stays outside the window, whatever its stamp says', () => {
    // stampChange re-stamps `t` at Date.now() on every later edit too, so correcting a typo in
    // a five-year-old entry leaves it carrying today's stamp; its own date keeps it out of the
    // 30-day window instead of pulling the old weight in as a fresh measurement.
    const corrected = { d: '2021-01-05', w: 90, t: Date.now() } // edited a moment ago
    mount([corrected, { d: ago(3), w: 76.7, t: stamp }, { d: ago(0), w: 76.5, t: stamp }])
    expect(requiredTestValue(requiredTestValue(tile()).querySelector<HTMLElement>('.v')).textContent).toBe(deltaTile(76.5 - 76.7))
  })
})
