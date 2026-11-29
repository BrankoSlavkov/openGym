/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
// Time per exercise on Stats: each exercise's average time a session, from its ticks
// (lib/exercise-time.js), longest first, over the picked range.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ history: vi.fn<(id: string) => void>() }))
vi.mock('../components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<object>()),
  exerciseHistorySheet: mocks.history,
}))

import ExerciseTimeCard from './stats/ExerciseTimeCard.solid.tsx'
import type { ProfileState } from '../store/useStore.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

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

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

const rows = () => [...host.querySelectorAll<HTMLElement>('.sbar-row')].map((el) => el.textContent)

describe('Stats — time per exercise', () => {
  it('lists each exercise’s average a session, longest first, over the last 3 months', () => {
    interact(() => root.render(() => <ExerciseTimeCard S={S as unknown as ProfileState} />))
    expect(rows()).toHaveLength(2)
    expect(rows()[0]).toContain('8 min')
    expect(rows()[1]).toContain('2 min')
    interact(() => requiredTestValue(host.querySelector<HTMLElement>('.sbar-row')).click())
    expect(mocks.history).toHaveBeenCalledWith('0025')
  })

  it('takes in older workouts on All', () => {
    interact(() => root.render(() => <ExerciseTimeCard S={S as unknown as ProfileState} />))
    interact(() =>
      requiredTestValue(
        [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'All'),
      ).click(),
    )
    expect(rows()[0]).toContain('12 min')
  })
})
