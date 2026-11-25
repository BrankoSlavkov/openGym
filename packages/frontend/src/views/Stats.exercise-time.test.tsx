import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Time per exercise on Stats: each exercise's average time a session, from its ticks
// (lib/exercise-time.js), longest first, over the picked range.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ history: vi.fn<typeof import('../sheets.tsx').exerciseHistorySheet>() }))
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => vi.fn() }))
vi.mock('../sheets.tsx', () => ({
  bwSheet: vi.fn(),
  goalSheet: vi.fn(),
  calendarSheet: vi.fn(),
  workoutDetailSheet: vi.fn(),
  exerciseHistorySheet: mocks.history,
  WorkoutRow: () => React.createElement('div'),
  bwDeltaColor: () => '',
  weighInsSheet: vi.fn(),
}))
vi.mock('../components/Heatmap.tsx', () => ({ default: () => React.createElement('div') }))
vi.mock('../components/LineChart.tsx', () => ({ default: () => React.createElement('div') }))
vi.mock('../components/BodyMap.tsx', () => ({ default: () => React.createElement('div'), BodyMapLegend: () => null }))

import { ExerciseTimeCard } from './Stats.tsx'

const MIN = 60000
const DAY = 86400000
const tick = (start: number, min: number) => ({ w: 50, r: 8, done: true, at: start + min * MIN })
const session = (daysAgo: number, entries: (start: number) => import('../lib/domain-types.ts').WorkoutEntry[]) => {
  const start = Date.now() - daysAgo * DAY
  return { id: 'w' + daysAgo, d: '2026-10-01', start, end: start + 60 * MIN, entries: entries(start) }
}
const S = {
  unit: 'kg' as const,
  workouts: [
    session(200, (s: number) => [{ id: '0025', sets: [tick(s, 16)] }]),
    session(3, (s: number) => [
      { id: '0025', sets: [tick(s, 4), tick(s, 8)] },
      { id: '0032', sets: [tick(s, 10)] },
    ]),
  ],
}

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
})

const rows = () => [...host.querySelectorAll<HTMLElement>('.sbar-row')].map((el) => el.textContent)

describe('Stats — time per exercise', () => {
  it('lists each exercise’s average a session, longest first, over the last 3 months', () => {
    void act(() => root.render(<ExerciseTimeCard S={S} />))
    expect(rows()).toHaveLength(2)
    expect(rows()[0]).toContain('8 min')
    expect(rows()[1]).toContain('2 min')
    void act(() => requiredTestValue(host.querySelector<HTMLElement>('.sbar-row')).click())
    expect(mocks.history).toHaveBeenCalledWith('0025')
  })

  it('takes in older workouts on All', () => {
    void act(() => root.render(<ExerciseTimeCard S={S} />))
    void act(() => requiredTestValue([...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'All')).click())
    expect(rows()[0]).toContain('12 min')
  })
})
