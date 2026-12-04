/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
// Settings → Units → "Count warm-ups in volume" (#719): off until switched on, and the switch
// stores the choice and nothing else (saved workouts keep their work-set volume).
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import UnitsPage from './settings/UnitsPage.solid.tsx'
import { setSettingsProfile } from './settings/profile-fixture.test-util.ts'
import { useStore } from '../store/useStore.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  setSettingsProfile({
    unit: 'kg',
    restSec: 90,
    restPauseSec: 15,
    sound: false,
    effort: 'none',
    gifSize: 'full',
    workouts: [],
    routines: [],
    exWeights: {},
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

const mount = () => interact(() => root.render(() => <UnitsPage />))
const toggle = () => host.querySelector<HTMLElement>('[aria-label="Count warm-ups in volume"]')

describe('Settings: count warm-ups in volume', () => {
  it('is off for a profile that never chose', () => {
    mount()
    expect(toggle()).not.toBeNull()
    expect(requiredTestValue(toggle()).getAttribute('aria-checked')).toBe('false')
  })

  it('stores the choice and leaves the workouts alone', () => {
    useStore.getState().S.workouts = [
      {
        id: 'a',
        d: '2026-10-01',
        vol: 600,
        entries: [
          {
            id: '0025',
            sets: [
              { w: 20, r: 10, done: true, warmup: true, phase: 'warmup' },
              { w: 60, r: 10, done: true },
            ],
          },
        ],
      },
    ]
    const before = structuredClone(useStore.getState().S)
    mount()
    interact(() => {
      requiredTestValue(toggle()).click()
    })
    expect(useStore.getState().S.volumeWarmups).toBe(true)
    expect({ ...useStore.getState().S, volumeWarmups: undefined }).toEqual({ ...before, volumeWarmups: undefined })
    mount()
    interact(() => {
      requiredTestValue(toggle()).click()
    })
    expect(useStore.getState().S.volumeWarmups).toBe(false)
  })
})

// Its neighbour, "Count body weight in bodyweight lifts" (#794): same shape, its own key.
describe('Settings: count body weight in bodyweight lifts', () => {
  const bwToggle = () => host.querySelector<HTMLElement>('[aria-label="Count body weight in bodyweight lifts"]')
  it('is off for a profile that never chose', () => {
    mount()
    expect(bwToggle()).not.toBeNull()
    expect(requiredTestValue(bwToggle()).getAttribute('aria-checked')).toBe('false')
  })

  it('stores the choice and leaves the workouts and the warm-up switch alone', () => {
    useStore.getState().S.workouts = [
      { id: 'a', d: '2026-10-01', vol: 0, entries: [{ id: '0652', sets: [{ w: 0, r: 8, done: true }] }] },
    ]
    useStore.getState().S.bodyweight = [{ d: '2026-10-01', w: 80 }]
    const before = structuredClone(useStore.getState().S)
    mount()
    interact(() => {
      requiredTestValue(bwToggle()).click()
    })
    expect(useStore.getState().S.volumeBodyweight).toBe(true)
    expect(useStore.getState().S.volumeWarmups).toBeUndefined()
    expect({ ...useStore.getState().S, volumeBodyweight: undefined }).toEqual({
      ...before,
      volumeBodyweight: undefined,
    })
    mount()
    interact(() => {
      requiredTestValue(bwToggle()).click()
    })
    expect(useStore.getState().S.volumeBodyweight).toBe(false)
  })
})
