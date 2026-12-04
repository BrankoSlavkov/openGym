import { legacyProfileFixture } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Settings → Modules on Home: a module switched off takes its cards with it, and brings them
// back when it is on again. Visibility only; what the cards do is their own tests'.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../store/useStore.ts'
import { presetModules } from '../lib/modules.ts'
import Home from './Home.tsx'
import { setNav } from '../lib/nav.ts'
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

const today = new Date().toISOString().slice(0, 10)
const mountWith = (
  modules:
    | Partial<
        Record<
          'body' | 'effort' | 'plates' | 'coach' | 'strength' | 'videos' | 'health' | 'motivation' | 'community',
          boolean
        >
      >
    | null
    | undefined,
  extra = {},
) => {
  useStore.setState((s) => ({
    S: legacyProfileFixture({
      ...requiredTestValue(s.S),
      routines: [{ id: 'r1', name: 'Push', ex: [] }],
      workouts: [{ id: 'w1', d: today, start: Date.now() - 4e6, end: Date.now() - 3e6, entries: [] }],
      bodyweight: [{ d: today, w: 80, t: Date.now() }],
      dayPlan: {},
      week: {},
      active: null,
      modules: modules ?? undefined,
      homeMuscleSets: false,
      ...extra,
    }),
    user: null,
  }))
  void interact(() => root.render(() => <Home />))
}
const heads = () => [...host.querySelectorAll<HTMLElement>('.card-head-title')].map((el) => el.textContent)

describe('Home follows the modules', () => {
  it('Everything: the weight card and the streak are there, no check-in', () => {
    mountWith(undefined)
    expect(heads()).toContain('Body weight')
    expect(heads()).not.toContain('Check in')
    expect(heads().some((h) => /week streak/.test(h))).toBe(true)
  })

  it('Just training: none of them, and the week strip and today row stay', () => {
    mountWith(presetModules('training'))
    expect(heads()).not.toContain('Body weight')
    expect(heads()).not.toContain('Check in')
    expect(heads().some((h) => /week streak/.test(h))).toBe(false)
    expect(host.querySelector<HTMLElement>('[data-tour="today"]')).toBeTruthy()
    expect(host.querySelector<HTMLElement>('.week')).toBeTruthy()
  })

  it('one module at a time, and back on brings it back', () => {
    mountWith({ body: false })
    expect(heads()).not.toContain('Body weight')
    mountWith({ body: true })
    expect(heads()).toContain('Body weight')
  })
})
