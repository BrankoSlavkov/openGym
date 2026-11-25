import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
import { syncPushSubscription } from '../lib/push.ts'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null, toast: null as null | import('vite-plus/test').Mock<((...args: unknown[]) => unknown)> ,
snapshot: () => ({
    S: state.S,
    user: { id: 'u1', name: 'Test' }, // the Notifications card is signed-in (or mobile) only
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
  const snap = () => ({ toast: mocks.toast, openSheet: vi.fn() })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(() => new Promise(() => {})),
  webauthnOK: () => false,
  passkeyLogin: vi.fn(),
  passkeyRegister: vi.fn(),
  IS_ANDROID: false,
}))
// The switch is what this file is about, so push.ts is a supported browser whose sync with the
// server each test decides.
vi.mock('../lib/push.ts', () => ({
  pushSupported: () => true,
  enablePush: vi.fn(async () => {}),
  disablePush: vi.fn(async () => {}),
  sendTestPush: vi.fn(),
  syncPushSubscription: vi.fn(async () => true),
}))
vi.mock('../lib/wakelock.ts', () => ({ wakeLockSupported: () => false }))
vi.mock('../sheets.tsx', () => ({
  starterPlanSheet: vi.fn(),
  confirmSheet: vi.fn(),
  equipmentProfileSheet: vi.fn(),
}))

globalThis.__APP_VERSION__ ??= 'test'

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  mocks.S = {
    unit: 'kg',
    restSec: 90,
    restPauseSec: 15,
    sound: true,
    effort: 'none',
    gifSize: 'full',
    workouts: [],
    routines: [],
    exWeights: {},
  }
  mocks.toast = vi.fn()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const mount = async () => {
  await act(async () => {
    root.render(<Settings page="reminders" />)
  })
}
const rowTitled = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title)
const switchIn = (row: HTMLElement|undefined) =>
  requiredTestValue(row).querySelector<HTMLElement>('[role="switch"]') || requiredTestValue(row).querySelector<HTMLInputElement>('input[type="checkbox"]') || requiredTestValue(row).querySelector('button')

// What the switch reads when Settings opens. "On" is the server holding this browser's
// subscription; when the server cannot be asked, the browser's own side stands in. A server that
// refused the subscription, a fresh one included (lib/push.js register), has answered, and the
// browser's side must not turn that into "on".
describe('Settings — what the Notifications switch shows when it opens', () => {
  const switchState = () => requiredTestValue(switchIn(rowTitled('Push notifications'))).getAttribute('aria-checked')
  const originalWorker = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker')
  const browserHolds = (subscription: { endpoint: string }) =>
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { ready: Promise.resolve({ pushManager: { getSubscription: async () => subscription } }) },
    })
  afterEach(() => {
    if (originalWorker) Object.defineProperty(navigator, 'serviceWorker', originalWorker)
    else Reflect.deleteProperty(navigator, 'serviceWorker')
    vi.mocked(syncPushSubscription)
      .mockReset()
      .mockImplementation(async () => true)
  })

  it("on, when the server holds this browser's subscription", async () => {
    await mount()
    expect(switchState()).toBe('true')
    expect(mocks.toast).not.toHaveBeenCalled()
  })

  it("the browser's side, when the server cannot be asked", async () => {
    browserHolds({ endpoint: 'https://push.example/e1' })
    vi.mocked(syncPushSubscription).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await mount()
    expect(switchState()).toBe('true')
    expect(mocks.toast).not.toHaveBeenCalled()
  })

  it("off, with the server's reason, when the server refused this browser's subscription", async () => {
    // By this point the real register() has dropped both subscriptions, so the browser holds
    // none. One is left here anyway, so the switch reads off because the server refused, and not
    // only because the fallback found nothing.
    browserHolds({ endpoint: 'https://push.example/e1' })
    vi.mocked(syncPushSubscription).mockRejectedValueOnce(
      Object.assign(new Error('this subscription belongs to another account'), { status: 409, refused: true }),
    )
    await mount()
    expect(switchState()).toBe('false')
    expect(mocks.toast).toHaveBeenCalledWith('this subscription belongs to another account')
  })
})
