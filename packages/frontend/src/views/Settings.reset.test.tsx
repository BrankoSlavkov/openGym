import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'


// The About page's footer. "Reset everything" moved with the Solid Data page
// (views/settings/DataPage.solid.test.tsx).
const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null, user: null as null | { uid: string; name: string; } ,
replaceState: vi.fn(),
resetEverything: vi.fn(),
confirmSheet: vi.fn<typeof import('../sheets.tsx').confirmSheet>(),
api: vi.fn((_path: string, _opts?: { method: string; body: string }) => Promise.resolve({ ok: true })),
toast: vi.fn(),
snapshot: () => ({
    S: state.S,
    user: state.user,
    update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
      const next = structuredClone(state.S)
      mut(requiredTestValue(next))
      state.S = next
    },
    replaceState: state.replaceState,
    resetEverything: state.resetEverything,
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
  useStore.select = (select: (state: ReturnType<typeof mocks.snapshot>) => unknown) => () => select(mocks.snapshot())
  // data/session.solid.ts (imported through Settings' backup actions) listens for account changes.
  useStore.subscribe = () => () => {}
  return { useStore, DEF: { reminder: { time: '17:30' }, workouts: [] }, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({ toast: (...a: Parameters<NonNullable<typeof mocks.toast>>) => mocks.toast(...a), openSheet: vi.fn() })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/api.ts', () => ({
  api: (...a: Parameters<NonNullable<typeof mocks.api>>) => mocks.api(...a),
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
  starterPlanSheet: vi.fn(),
  confirmSheet: (...a: Parameters<NonNullable<typeof mocks.confirmSheet>>) => mocks.confirmSheet(...a),
  equipmentProfileSheet: vi.fn(),
  menuSheet: vi.fn(),
}))

globalThis.__APP_VERSION__ ??= 'test'

let host: HTMLElementTagNameMap['div'], root: TestRoot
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
  mocks.user = null
  mocks.replaceState.mockClear()
  mocks.resetEverything.mockClear()
  mocks.confirmSheet.mockClear()
  mocks.api.mockClear()
  mocks.toast.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})


describe('Settings — footer', () => {
  it('links the source code to its home on GitHub, on About & updates', async () => {
    void interact(() => root.render(<Settings page="about" />))
    await vi.waitFor(() => expect(host.querySelector('.sp-version')).toBeTruthy())
    const link = [...host.querySelectorAll<HTMLAnchorElement>('a')].find((a) => a.textContent === 'Source code')
    expect(requiredTestValue(link).getAttribute('href')).toBe('https://github.com/DuarteSantos8/openGym')
  })
})
