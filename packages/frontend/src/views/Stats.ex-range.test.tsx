import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Issue #511: the Exercise progress card gets the Body weight card's 1M / 3M / 1Y / All range.
// It cuts every chart mode to the range, starts on All, keeps "Best:" all-time, and says so when
// the range holds fewer than two workouts instead of drawing a lone dot.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Stats from './Stats.tsx'
import { pickFrom } from './stats-pick.test-util.ts'

const mocks = vi.hoisted(() => ({ charts: [] as Array<import("../components/LineChart.tsx").LineChartProps>, S: null as import('../lib/domain-types.ts').AppState | null }))
vi.mock('../store/useStore.ts', () => ({ useStore: <T,>(selector: (state: { S: typeof mocks.S }) => T) => selector({ S: mocks.S }) }))
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.tsx', () => ({
  bwSheet: () => {},
  goalSheet: () => {},
  calendarSheet: () => {},
  workoutDetailSheet: () => {},
  exerciseHistorySheet: () => {},
  WorkoutRow: () => null,
  bwDeltaColor: () => 'inherit',
}))
vi.mock('../components/LineChart.tsx', () => ({
  default: (props: Parameters<typeof import('../components/LineChart.tsx').default>[0]) => {
    mocks.charts.push(props)
    return null
  },
}))
vi.mock('../components/Heatmap.tsx', () => ({ default: () => null }))
vi.mock('../components/BodyMap.tsx', () => ({ default: () => null, BodyMapLegend: () => null }))

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const BENCH = '0025'
const DAY = 86400000
// A bench session `ago` days back, two working sets at weight w.
const session = (ago: number, w: number) => {
  const start = Date.now() - ago * DAY
  return {
    id: 'w' + ago,
    d: new Date(start).toISOString().slice(0, 10),
    start,
    end: start + 3600000,
    name: 'Push',
    entries: [
      {
        id: BENCH,
        target: { id: BENCH, sets: 2, reps: 5 },
        sets: [
          { w, r: 5, done: true },
          { w, r: 4, done: true },
        ],
      },
    ],
  }
}
let root: import('react-dom/client').Root, host: HTMLElementTagNameMap['div']
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  mocks.charts = []
})

function mount(workouts: { id: string; d: string; start: number; end: number; name: string; entries: { id: string; target: { id: string; sets: number; reps: number; }; sets: { w: number; r: number; done: boolean; }[]; }[]; }[]) {
  mocks.S = {
    body: 'male',
    effort: 'none',
    unit: 'kg',
    targetW: null,
    bodyweight: [],
    routines: [],
    exWeights: {},
    workouts,
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() => root.render(<Stats />))
}
// The exercise card's chart (150 tall) is the last one drawn; Body weight's is 160 and Effort's 140.
const exChart = () => mocks.charts.filter((c) => c.h === 150).at(-1)
const exCard = () =>
  [...host.querySelectorAll<HTMLElement>('.card')].find((c) => c.querySelector<HTMLElement>('h2')?.textContent === 'Exercise progress')
const press = (scope: HTMLElement|undefined, label: string) =>
  act(() => requiredTestValue([...requiredTestValue(scope).querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === label)).click())

describe('Stats: exercise progress date range', () => {
  it('starts on All and cuts the top-set line to the picked range, Best staying all-time', () => {
    mount([session(400, 100), session(200, 90), session(60, 70), session(10, 75), session(3, 80)])
    const card = exCard()
    expect([...requiredTestValue(card).querySelectorAll<HTMLButtonElement>('.seg button.on')].map((b) => b.textContent)).toEqual(['All'])
    expect([...requiredTestValue(card).querySelectorAll<HTMLElement>('.lrow-v')].map((v) => v.textContent)).toContain('Top set')
    expect(requiredTestValue(requiredTestValue(exChart()).points).map((p) => p.y)).toEqual([100, 90, 70, 75, 80])

    void press(card, '1M')
    expect(requiredTestValue(requiredTestValue(exChart()).points).map((p) => p.y)).toEqual([75, 80])
    void press(card, '3M')
    expect(requiredTestValue(requiredTestValue(exChart()).points).map((p) => p.y)).toEqual([70, 75, 80])
    expect(requiredTestValue(card).textContent).toContain('Best: 100 kg')
  })

  it('applies to the other chart modes too', () => {
    mount([session(400, 100), session(200, 90), session(60, 70), session(10, 75), session(3, 80)])
    const card = exCard()
    pickFrom(requiredTestValue(card), 'Chart', 'Est. 1RM')
    const all = requiredTestValue(requiredTestValue(exChart()).points).length
    void press(card, '1M')
    expect(all).toBe(5)
    expect(requiredTestValue(exChart()).points).toHaveLength(2)
    pickFrom(requiredTestValue(card), 'Chart', 'Per set')
    const chart = exChart()
    expect(requiredTestValue(chart).points).toHaveLength(2)
    expect(requiredTestValue(requiredTestValue(chart).series).every((s) => s.points?.length === 2)).toBe(true)
  })

  it('shows a hint instead of the chart when the range holds fewer than two workouts', () => {
    mount([session(400, 100), session(200, 90), session(5, 80)])
    const card = exCard()
    void press(card, '1M')
    expect(requiredTestValue(card).textContent).toContain('Fewer than two workouts in this period. Pick a longer one.')
    mocks.charts = []
    void press(card, '1Y')
    expect(requiredTestValue(card).textContent).not.toContain('Fewer than two workouts')
    expect(requiredTestValue(requiredTestValue(exChart()).points).map((p) => p.y)).toEqual([90, 80])
  })
})
