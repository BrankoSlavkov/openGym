import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'


const mocks = vi.hoisted(() => {
  const state = { menu: null as import('../sheets.tsx').MenuOptions | null, wheel: null as Parameters<typeof import('../components/DurationWheel.tsx').durationSheet>[0] | null, S: null as import('../lib/domain-types.ts').AppState | null ,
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
  barDefaultsSheet: vi.fn(),
  menuSheet: (opts: Parameters<typeof import('../sheets.tsx').menuSheet>[0]) => {
    mocks.menu = opts
  },
}))
vi.mock('../components/DurationWheel.tsx', () => ({
  durationSheet: (opts: Parameters<typeof import('../components/DurationWheel.tsx').durationSheet>[0]) => {
    mocks.wheel = opts
  },
}))

// The Settings view reads the build-time version constant at render time.
globalThis.__APP_VERSION__ ??= 'test'

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  mocks.menu = null
  mocks.wheel = null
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
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

const mount = (page?: React.ComponentProps<typeof Settings>['page']) => interact(() => root.render(<Settings page={page} />))
const row = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title)

// Rest between warm-ups moved with the Solid RestSection (views/settings/RestSection.solid.test.tsx).

// Discord (adam934912): Your bars sits next to the plates and says which bars are yours.
describe('Settings: your bars', () => {
  it('reads the standard bars, then the ones you set for this unit', () => {
    void mount('equipment')
    expect(requiredTestValue(row('Your bars')).textContent).toContain('Standard bars. Tap if yours are lighter.')
    mocks.S = { ...mocks.S, barDefaults: { kg: { 'olympic barbell': 15 }, lb: { barbell: 35 } } }
    void mount('equipment')
    expect(requiredTestValue(row('Your bars')).textContent).toContain('Olympic barbell 15 kg')
    expect(requiredTestValue(row('Your bars')).textContent).not.toContain('35')
  })
})
