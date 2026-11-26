import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


/* Settings → "Server & sync": which server, which account, how things stand, when this device
   last held what the server holds, how much is still waiting, and "Sync now" with its outcome.
   Then the way out — Disconnect, Sign out, Sign out everywhere — which no longer promises a sync
   it never checked, and which asks before leaving changes the server has not got: try again,
   export a backup, or go ahead anyway with the changes kept on the device. */
const mocks = vi.hoisted(() => {
  const state = {
    S: null as import('../lib/domain-types.ts').AppState | null,
    user: null as null | { id: string; name: string; },
    sync: null as null | { status: string; offline: boolean; pending: boolean; auth: boolean; lastError: null; lastSynced: number; server: string; },
    unsynced: { owed: false, count: 0 },
    kept: [] as { server: string; uid: string; name: string; at: number }[],
    sheets: [] as { render: import('../store/useUI.ts').SheetEntry['render']; opts?: import('../store/useUI.ts').SheetOptions }[],
    navs: [] as string[],

toast: vi.fn(),
confirmSheet: vi.fn(),
syncNow: vi.fn(async () => state.sync),
signOut: vi.fn(),
signOutAll: vi.fn(),
shareExport: vi.fn(async () => {}),
snapshot: () => ({
    S: state.S,
    user: state.user,
    sync: state.sync,
    update: vi.fn(),
    replaceState: vi.fn(),
    setUser: vi.fn(),
    pullState: vi.fn(),
    pushState: vi.fn(),
    resetDemo: vi.fn(),
    syncNow: state.syncNow,
    unsyncedChanges: () => state.unsynced,
    keptChanges: async () => state.kept,
    signOut: state.signOut,
    signOutAll: state.signOutAll,
    adoptProfile: vi.fn(),
  }),
}







  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  // The sign-out question is Solid (OwedSheet.solid.tsx): it reads slices through select.
  useStore.select = (selector: (state: ReturnType<typeof mocks.snapshot>) => unknown) => () => selector(mocks.snapshot())
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({
    toast: (...a: Parameters<NonNullable<typeof mocks.toast>>) => mocks.toast(...a),
    openSheet: (render: import('../store/useUI.ts').SheetEntry['render'], opts?: import('../store/useUI.ts').SheetOptions) => {
      mocks.sheets.push({ render, opts })
      return {}
    },
  })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => (to: string) => mocks.navs.push(to) }))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(() => Promise.resolve({})),
  webauthnOK: () => true,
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
  askAddDeviceData: vi.fn(),
}))

globalThis.__APP_VERSION__ ??= 'test'

const BASE = 'https://gym.example.com'
const USER = { id: 'u1', name: 'andi' }
const sync = (status: string, extra = {}) => ({
  status,
  offline: false,
  pending: false,
  auth: false,
  lastError: null,
  lastSynced: 0,
  server: BASE,
  ...extra,
})

const mounted: { root: TestRoot; host: HTMLDivElement }[] = []
function mount(el: React.ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push({ root, host })
  interact(() => root.render(el))
  return host
}
const settle = () => interact(() => new Promise((r) => setTimeout(r, 0)))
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
  mocks.user = USER
  mocks.sync = sync('ok', { lastSynced: Date.now() - 5 * 60000 })
  mocks.unsynced = { owed: false, count: 0 }
  mocks.kept = []
  mocks.sheets.length = 0
  mocks.navs.length = 0
  for (const f of [mocks.toast, mocks.confirmSheet, mocks.syncNow, mocks.signOut, mocks.signOutAll, mocks.shareExport])
    f.mockClear()
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach(({ root, host }) => {
      root.unmount()
      host.remove()
    })
  })
})

const block = (page: HTMLDivElement) =>
  [...page.querySelectorAll<HTMLElement>('.sect')].find((s) => s.querySelector<HTMLElement>('.sect-t')?.textContent === 'Server & sync')
const rowByTitle = (el: HTMLElement, title: string) =>
  [...el.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title)
const buttonByText = (el: HTMLElement, text: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === text)
const openSheet = (i = -1) => mount(requiredTestValue(mocks.sheets.at(i)).render(() => {}))

describe('Server & sync', () => {
  it('a browser with a server error shows the HTTP code; one that never synced here says so', () => {
    mocks.sync = sync('error', { pending: true, lastError: { status: 502, code: 'http' } })
    mocks.unsynced = { owed: true, count: 1 }
    const page = mount(<Settings page="account" />)
    const status = rowByTitle(requiredTestValue(block(page)), 'Server error (HTTP 502)')
    expect(requiredTestValue(status).textContent).toContain('Not synced with this server yet')
    expect(requiredTestValue(status).textContent).toContain('Not on your server yet: 1 change')
    // The browser's account rows follow in their own section.
    expect(rowByTitle(page, 'Sign out')).toBeTruthy()
  })

  it('while everything is fine, a change still in its debounce is not counted as waiting', () => {
    mocks.unsynced = { owed: true, count: 1 }
    const page = mount(<Settings page="account" />)
    expect(requiredTestValue(rowByTitle(requiredTestValue(block(page)), 'All synced')).textContent).not.toContain('Not on your server yet')
  })

  it('signed in as another account, the changes kept for the first are listed in the block', async () => {
    mocks.user = { id: 'u2', name: 'bea' }
    mocks.kept = [{ server: BASE, uid: 'u1', name: 'andi', at: 1 }]
    const page = mount(<Settings page="account" />)
    await settle()
    expect(rowByTitle(requiredTestValue(block(page)), 'Changes kept for andi')).toBeTruthy()
  })
})

describe('leaving the server', () => {
  const confirm = () => requiredTestValue(mocks.confirmSheet.mock.calls.at(-1))[0]

  it('a browser the server refuses is told to sign in again, next to the button that does', async () => {
    mocks.sync = sync('auth', { auth: true, pending: true, lastError: { status: 401, code: 'auth' } })
    mocks.signOut.mockResolvedValueOnce({ owed: true, count: 2 })
    const page = mount(<Settings page="account" />)
    void interact(() => requiredTestValue(rowByTitle(page, 'Sign out')).click())
    await interactAsync(async () => {
      await confirm().onConfirm()
    })
    const sheet = openSheet()
    expect(sheet.textContent).toContain('Sign in again, or export a backup first.')
    expect(sheet.textContent).not.toContain('Try again')
    expect(buttonByText(sheet, 'Sign in with passkey')).toBeTruthy()
  })
})

/* "Delete my account": wherever there is a server account, and nowhere there is none. Once it is
   gone, Settings goes home. */
describe('deleting the account', () => {
  it('no account, no row: a guest', async () => {
    mocks.user = null
    mocks.sync = sync('local', { server: null })
    expect(rowByTitle(mount(<Settings page="account" />), 'Delete my account')).toBeUndefined()
  })
})
