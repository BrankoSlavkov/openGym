// The stand-ins the SyncBanner tests share (SyncBanner.solid.test.tsx, SyncBanner.more.solid.test.tsx):
// a store whose `sync` each test sets, the UI store, the demo flag, the passkey call, and the
// network. No app module is imported here, so a test file can mock with it before anything loads:
//
//   const { mocks } = await vi.hoisted(() => import('./sync-banner.test-util.ts'))
//   vi.mock('../store/useStore.ts', async () => (await import('./sync-banner.test-util.ts')).storeModule())
import { vi } from 'vite-plus/test'
import type { SyncInfo } from '../store/useStore.ts'
import type { SheetOptions } from '../store/useUI.ts'
import type { AppState } from '../lib/domain-types.ts'

export const mocks = (() => {
  const state = {
    DEMO: false,
    webauthn: true,
    user: null as { id: string; name: string } | null,
    guest: false,
    sync: null as SyncInfo | null,
    S: {} as AppState,
    sheets: [] as { render: (close: () => void) => unknown; opts?: SheetOptions }[],
    navs: [] as string[],
    toast: vi.fn(),
    syncNow: vi.fn(async () => state.sync),
    passkeyLogin: vi.fn(async () => ({ id: 'u1', name: 'andi' })),
    update: vi.fn((mut: (S: AppState) => void) => {
      state.S = { ...state.S }
      mut(state.S)
    }),
    snapshot: () => ({
      S: state.S,
      user: state.user,
      sync: state.sync,
      isGuest: () => state.guest,
      syncNow: state.syncNow,
      update: state.update,
      setUser: vi.fn(),
      adoptProfile: vi.fn(async () => ({})),
    }),
  }
  return state
})()

type Snap = ReturnType<typeof mocks.snapshot>
export function storeModule() {
  const useStore = (selector?: (state: Snap) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  // Not reactive: a test draws the banner again after changing the store.
  useStore.select = (selector: (state: Snap) => unknown) => () => selector(mocks.snapshot())
  return { useStore }
}
export function uiModule() {
  const snap = () => ({
    toast: (...a: unknown[]) => mocks.toast(...a),
    openSheet: (render: (close: () => void) => unknown, opts?: SheetOptions) => {
      mocks.sheets.push({ render, opts })
      return {}
    },
  })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
}
export const navModule = () => ({ nav: (to: string) => mocks.navs.push(to) })
export const demoModule = () => ({
  get DEMO() {
    return mocks.DEMO
  },
})
export const apiModule = () => ({
  webauthnOK: () => mocks.webauthn,
  passkeyLogin: () => mocks.passkeyLogin(),
})

export const BASE = 'https://gym.example.com'
export const sync = (
  status: string,
  extra: Omit<Partial<SyncInfo>, 'lastError'> & {
    lastError?: { status: number; code?: string }
    user?: null
    guest?: boolean
  } = {},
): SyncInfo => ({
  status: status as SyncInfo['status'],
  held: false,
  offline: false,
  pending: false,
  auth: false,
  lastSynced: 0,
  server: BASE,
  ...extra,
  lastError: extra.lastError ? { ...extra.lastError, code: extra.lastError.code || '' } : null,
})

// Whether the device has a network (navigator.onLine), and the event that says it changed.
export const network = (on: boolean) => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => on })
  window.dispatchEvent(new Event(on ? 'online' : 'offline'))
}

/** Puts every stand-in back to a signed-in, synced device online. */
export function resetMocks() {
  network(true)
  Object.assign(mocks, {
    DEMO: false,
    webauthn: true,
    user: { id: 'u1', name: 'andi' },
    guest: false,
    sync: sync('ok'),
    S: {},
  })
  mocks.sheets.length = 0
  mocks.navs.length = 0
  mocks.toast.mockClear()
  mocks.syncNow.mockClear()
  mocks.passkeyLogin.mockClear()
  mocks.update.mockClear()
}
