/** @jsxImportSource @solidjs/web */
import { legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// A weekday with one routine read "1 routines" (QA copy): the header formatted the count
// with the plural key only, although both forms have been in every pack for a long time.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Plan from './Plan.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mocks = vi.hoisted(() => {
  const state = {
    S: null as import('../lib/domain-types.ts').AppState | null,
    snapshot: () => ({
      S: state.S,
      user: null,
      update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
        const next = structuredClone(state.S)
        mut(requiredTestValue(next))
        state.S = next
      },
    }),
  }

  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) =>
    selector ? selector(mocks.snapshot()) : mocks.snapshot()
  useStore.getState = mocks.snapshot
  useStore.select = (sel: (state: ReturnType<typeof mocks.snapshot>) => unknown) => () => sel(mocks.snapshot())
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../lib/nav.ts', async (orig) => ({ ...(await orig<object>()), nav: () => {} }))
vi.mock('../components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<object>()),
  dayAssignSheet: vi.fn(),
  starterPlanSheet: vi.fn(),
}))

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  mocks.S = {
    unit: 'kg',
    workouts: [],
    exWeights: {},
    week: {},
    dayPlan: {},
    routines: [
      { id: 'r1', name: 'Push', emoji: legacyMissingEmoji, ex: [] },
      { id: 'r2', name: 'Pull', emoji: legacyMissingEmoji, ex: [] },
    ],
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

const mount = () => interact(() => root.render(() => <Plan />))
// a single routine says how many exercises it has; a combined day says how many routines
const countOn = (day: string) => host.querySelector<HTMLElement>(`.plan-day[aria-label="${day}"] .ss`)?.textContent

describe('Plan — the day header counts its routines', () => {
  it('names the exercises of a single routine, and counts the routines of a combined day', () => {
    requiredTestValue(mocks.S).week = { 1: ['r1'], 2: ['r1', 'r2'] }
    void mount()
    expect(countOn('Monday')).toBe('0 exercises')
    expect(countOn('Tuesday')).toBe('2 routines')
  })
})
