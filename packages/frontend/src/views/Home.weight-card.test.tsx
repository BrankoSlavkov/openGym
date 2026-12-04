/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { legacyProfileFixture } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
import { useStore } from '../store/useStore.ts'
import { isoOf } from '../lib/format.ts'
import Home from './Home.solid.tsx'
import { setNav } from '../lib/nav.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

vi.mock('../sheets.tsx', () => ({
  starterPlanSheet: vi.fn(),
  bwSheet: vi.fn(),
  weighInsSheet: vi.fn(),
  goalSheet: vi.fn(),
  dayOverrideSheet: vi.fn(),
  calendarSheet: vi.fn(),
  startFlow: vi.fn(),
  bwDeltaColor: () => '',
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

const mountWith = (showWeightCard: boolean | undefined, bodyweight: { d: string; w: number; t: number }[] = []) => {
  useStore.setState((s) => ({
    S: legacyProfileFixture({
      ...requiredTestValue(s.S),
      routines: [],
      workouts: [],
      bodyweight,
      dayPlan: {},
      week: {},
      active: null,
      showWeightCard,
      unit: 'kg',
    }),
    user: null,
  }))
  void interact(() => root.render(() => <Home />))
}
const weightHeading = () =>
  [...host.querySelectorAll<HTMLElement>('.card-head-title')].find((el) => el.textContent === 'Body weight')

describe('Home body-weight card preference', () => {
  it('shows the card for legacy profiles without the preference', () => {
    mountWith(undefined)
    expect(weightHeading()).toBeTruthy()
  })

  it('shows the card when enabled', () => {
    mountWith(true)
    expect(weightHeading()).toBeTruthy()
  })

  it('hides only the Home card when disabled', () => {
    mountWith(false)
    expect(weightHeading()).toBeFalsy()
  })
})

describe('Home 30-day weight change', () => {
  // Importing or correcting an old weigh-in gives it a fresh change stamp (issue #632).
  const stamp = Date.now()
  const historical = [
    { d: '2021-01-05', w: 90, t: stamp },
    { d: '2022-12-01', w: 76.3, t: stamp },
  ]
  const change = () =>
    [...host.querySelectorAll('b')].find((el) => el.parentElement?.textContent?.startsWith('30-day change'))

  it('shows no change when all weigh-ins are outside the window', () => {
    mountWith(true, historical)
    expect(change()?.textContent).toBe('–')
  })

  it('uses the dates of recent weigh-ins regardless of their change stamps', () => {
    mountWith(true, [
      ...historical,
      { d: isoOf(new Date(stamp - 5 * 86400000)), w: 77, t: stamp },
      { d: isoOf(new Date(stamp)), w: 76.5, t: stamp },
    ])
    expect(change()?.textContent).toBe('-0.5 kg')
  })
})
