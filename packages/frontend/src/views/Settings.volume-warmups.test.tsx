import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Settings → Units → "Count warm-ups in volume" (#719): off until switched on, and the switch
// stores the choice and nothing else (saved workouts keep their work-set volume).
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null ,
snapshot: () => ({
    S: state.S,
    user: null,
    update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
      const next = structuredClone(state.S)
      mut(requiredTestValue(next))
      state.S = next
    },
    replaceState: vi.fn(),
    setUser: vi.fn(),
    pullState: vi.fn(),
    pushState: vi.fn(),
    signOut: vi.fn(),
    signOutAll: vi.fn(),
    resetDemo: vi.fn(),
  }),
}

  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({ toast: vi.fn(), openSheet: vi.fn() })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(),
  webauthnOK: () => false,
  passkeyLogin: vi.fn(),
  passkeyRegister: vi.fn(),
  IS_ANDROID: false,
}))
vi.mock('../lib/push.ts', () => ({
  pushSupported: () => false,
  enablePush: vi.fn(),
  disablePush: vi.fn(),
  sendTestPush: vi.fn(),
}))
vi.mock('../lib/wakelock.ts', () => ({ wakeLockSupported: () => false }))
vi.mock('../sheets.tsx', () => ({
  loadStarterPlan: vi.fn(),
  starterPlanSheet: vi.fn(),
  confirmSheet: vi.fn(),
  equipmentProfileSheet: vi.fn(),
}))

// The Settings view reads the build-time version constant at render time.
globalThis.__APP_VERSION__ ??= 'test'

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  mocks.S = {
    unit: 'kg',
    restSec: 90,
    restPauseSec: 15,
    sound: false,
    effort: 'none',
    gifSize: 'full',
    workouts: [],
    routines: [],
    exWeights: {},
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const mount = () => act(() => root.render(<Settings page="units" />))
const toggle = () => host.querySelector<HTMLElement>('[aria-label="Count warm-ups in volume"]')

describe('Settings: count warm-ups in volume', () => {
  it('is off for a profile that never chose', () => {
    void mount()
    expect(toggle()).not.toBeNull()
    expect(requiredTestValue(toggle()).getAttribute('aria-checked')).toBe('false')
  })

  it('stores the choice and leaves the workouts alone', () => {
    requiredTestValue(mocks.S).workouts = [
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
    const before = structuredClone(mocks.S)
    void mount()
    act(() => {
      requiredTestValue(toggle()).click()
    })
    expect(requiredTestValue(mocks.S).volumeWarmups).toBe(true)
    expect({ ...mocks.S, volumeWarmups: undefined }).toEqual({ ...before, volumeWarmups: undefined })
    void mount()
    act(() => {
      requiredTestValue(toggle()).click()
    })
    expect(requiredTestValue(mocks.S).volumeWarmups).toBe(false)
  })
})

// Its neighbour, "Count body weight in bodyweight lifts" (#794): same shape, its own key.
describe('Settings: count body weight in bodyweight lifts', () => {
  const bwToggle = () => host.querySelector<HTMLElement>('[aria-label="Count body weight in bodyweight lifts"]')
  it('is off for a profile that never chose', () => {
    void mount()
    expect(bwToggle()).not.toBeNull()
    expect(requiredTestValue(bwToggle()).getAttribute('aria-checked')).toBe('false')
  })

  it('stores the choice and leaves the workouts and the warm-up switch alone', () => {
    requiredTestValue(mocks.S).workouts = [
      { id: 'a', d: '2026-10-01', vol: 0, entries: [{ id: '0652', sets: [{ w: 0, r: 8, done: true }] }] },
    ]
    requiredTestValue(mocks.S).bodyweight = [{ d: '2026-10-01', w: 80 }]
    const before = structuredClone(mocks.S)
    void mount()
    act(() => {
      requiredTestValue(bwToggle()).click()
    })
    expect(requiredTestValue(mocks.S).volumeBodyweight).toBe(true)
    expect(requiredTestValue(mocks.S).volumeWarmups).toBeUndefined()
    expect({ ...mocks.S, volumeBodyweight: undefined }).toEqual({ ...before, volumeBodyweight: undefined })
    void mount()
    act(() => {
      requiredTestValue(bwToggle()).click()
    })
    expect(requiredTestValue(mocks.S).volumeBodyweight).toBe(false)
  })
})
