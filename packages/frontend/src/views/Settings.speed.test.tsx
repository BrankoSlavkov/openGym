import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Settings → General → Speed unit (Discord "miles per hour"): follows the weight unit until
// chosen, and choosing converts nothing — speeds stay stored in km/h.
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
const segButton = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === label)

describe('Settings — speed unit', () => {
  it('shows km/h for a kg profile and mph for a pound profile until one is chosen', () => {
    void mount()
    expect(requiredTestValue(segButton('km/h')).getAttribute('aria-pressed')).toBe('true')
    void act(() => root.unmount())
    root = createRoot(host)
    requiredTestValue(mocks.S).unit = 'lb'
    void mount()
    expect(requiredTestValue(segButton('mph')).getAttribute('aria-pressed')).toBe('true')
  })

  it('stores the choice and nothing else', () => {
    requiredTestValue(mocks.S).routines = [{ id: 'c', name: 'Cardio', ex: [{ id: '2138', sets: 1, min: 20, speed: 8 }] }]
    const before = structuredClone(mocks.S)
    void mount()
    act(() => {
      requiredTestValue(segButton('mph')).click()
    })
    expect(requiredTestValue(mocks.S).speedUnit).toBe('mph')
    expect({ ...mocks.S, speedUnit: undefined }).toEqual({ ...before, speedUnit: undefined })
    void mount()
    expect(requiredTestValue(segButton('mph')).getAttribute('aria-pressed')).toBe('true')
    act(() => {
      requiredTestValue(segButton('km/h')).click()
    })
    expect(requiredTestValue(mocks.S).speedUnit).toBe('kmh')
  })
})
