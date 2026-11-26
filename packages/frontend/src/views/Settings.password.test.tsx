import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
import { loadPasswordSheets } from '../components/password/password-sheets-lazy.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


/* Settings with password sign-in (#118): the Password row in a signed-in browser's account
   section, the ways in for a guest — including one in a browser that cannot make a passkey —
   and "Sign in" after the server ended a session, which now asks which way before prompting
   for a passkey the account may not have. None of it appears unless the instance says
   `password_login`. */
const mocks = vi.hoisted(() => {
  // `kept` is one array for good: KeptChangesRows re-asks whenever the function changes, and a
  // fresh [] per answer would re-render it forever.
  const state = { S: null as import('../lib/domain-types.ts').AppState | null, user: null as null | { id: string; name: string; }, sync: null as null | { status: string; offline: boolean; pending: boolean; auth: boolean; lastError: null; lastSynced: number; server: null; } | { status: string; offline: boolean; pending: boolean; auth: boolean; lastError: { status: number; }; lastSynced: number; server: null; }, config: null as null | { password_login: boolean; }, webauthn: true, sheets: [] as { render: import('../store/useUI.ts').SheetEntry['render']; opts?: import('../store/useUI.ts').SheetOptions }[], kept: [] ,
passkeyLogin: vi.fn(async () => ({ id: 'u1', name: 'andi' })),
api: vi.fn(async (path) =>
    path === '/api/account/password' ? { set: false, setAt: null, passkeys: 1, name: 'andi', nameTaken: false } : {},
  ),
snapshot: () => ({
    S: state.S,
    user: state.user,
    sync: state.sync,
    config: state.config,
    update: vi.fn(),
    replaceState: vi.fn(),
    setUser: vi.fn(),
    pullState: vi.fn(),
    pushState: vi.fn(),
    resetDemo: vi.fn(),
    syncNow: vi.fn(),
    unsyncedChanges: () => ({ owed: false, count: 0 }),
    keptChanges: async () => state.kept,
    signOut: vi.fn(),
    signOutAll: vi.fn(),
    adoptProfile: vi.fn(),
  }),
}



  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  // The password sheets are Solid (A5) and read the config through select.
  useStore.select = (selector: (state: ReturnType<typeof mocks.snapshot>) => unknown) => () => selector(mocks.snapshot())
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({
    toast: vi.fn(),
    openSheet: (render: import('../store/useUI.ts').SheetEntry['render'], opts?: import('../store/useUI.ts').SheetOptions) => {
      mocks.sheets.push({ render, opts })
      return {}
    },
  })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/api.ts', () => ({
  api: (...a: Parameters<NonNullable<typeof mocks.api>>) => mocks.api(...a),
  webauthnOK: () => mocks.webauthn,
  passkeyLogin: (...a: Parameters<NonNullable<typeof mocks.passkeyLogin>>) => mocks.passkeyLogin(...a),
  passkeyRegister: vi.fn(),
  IS_ANDROID: false,
  passkeyAssertion: vi.fn(),
  passwordLogin: vi.fn(),
  passwordRegister: vi.fn(),
  passwordResetRedeem: vi.fn(),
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
  confirmSheet: vi.fn(),
  equipmentProfileSheet: vi.fn(),
  menuSheet: vi.fn(),
  askAddDeviceData: vi.fn(),
}))

globalThis.__APP_VERSION__ ??= 'test'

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
const section = (page: HTMLDivElement, title: string) =>
  [...page.querySelectorAll<HTMLElement>('.sect')].find((s) => s.querySelector<HTMLElement>('.sect-t')?.textContent === title)
const titles = (el: HTMLElement|undefined) => [...requiredTestValue(el).querySelectorAll<HTMLElement>('.lrow-t')].map((t) => t.textContent)
const rowByTitle = (el: HTMLElement|undefined, title: string) =>
  [...requiredTestValue(el).querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title)

// The password sheets load on first use (password-sheets-lazy.ts); here they open at once.
beforeAll(() => loadPasswordSheets())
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
  mocks.user = { id: 'u1', name: 'andi' }
  mocks.sync = {
    status: 'ok',
    offline: false,
    pending: false,
    auth: false,
    lastError: null,
    lastSynced: Date.now(),
    server: null,
  }
  mocks.config = { password_login: true }
  mocks.webauthn = true
  mocks.sheets.length = 0
  mocks.passkeyLogin.mockClear()
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach(({ root, host }) => {
      root.unmount()
      host.remove()
    })
  })
})

describe('Settings with password sign-in', () => {
  it('a signed-in browser gets a Password row in Account — and none on an instance without it', async () => {
    const page = mount(<Settings page="account" />)
    await settle()
    const account = section(page, 'Account')
    expect(titles(account)).toContain('Password')
    expect(requiredTestValue(rowByTitle(account, 'Password')).textContent).toContain(
      'Not set. Handy for signing in where passkeys don’t work.',
    )

    mocks.config = null
    const off = mount(<Settings page="account" />)
    await settle()
    expect(titles(section(off, 'Account'))).not.toContain('Password')
  })

  it('a guest in a browser without passkeys can create a profile and sign in with a password', () => {
    mocks.user = null
    mocks.sync = null
    mocks.webauthn = false
    const page = mount(<Settings page="account" />)
    const account = section(page, 'Account')
    expect(titles(account)).toEqual(['Create new profile', 'Sign in with password'])
    void interact(() => requiredTestValue(rowByTitle(account, 'Sign in with password')).click())
    const sheet = mount(requiredTestValue(mocks.sheets.at(-1)).render(() => {}))
    expect(requiredTestValue(sheet.querySelector<HTMLElement>('h3')).textContent).toBe('Sign in with password')

    mocks.config = null
    const off = mount(<Settings page="account" />)
    expect(titles(section(off, 'Account'))).toEqual(['Passkeys not supported in this browser.'])
  })

  // A guest who chose "Continue without account" in a browser that can make passkeys only had
  // the passkey ways in here: no password profile, no code from another device.
  it('a guest in a passkey browser can also create a password profile or use a code from another device', () => {
    mocks.user = null
    mocks.sync = null
    const page = mount(<Settings page="account" />)
    const account = section(page, 'Account')
    expect(titles(account)).toEqual([
      'Create passkey profile',
      'Sign in with passkey',
      'Create profile with a password',
      'Sign in with password',
      'Use a code from your other device',
    ])
    void interact(() => requiredTestValue(rowByTitle(account, 'Create profile with a password')).click())
    const sheet = mount(requiredTestValue(mocks.sheets.at(-1)).render(() => {}))
    expect(requiredTestValue(sheet.querySelector<HTMLElement>('h3')).textContent).toBe('Create your profile')
    expect(sheet.querySelector<HTMLInputElement>('input[name="new-password"]')).toBeTruthy()
    void interact(() => requiredTestValue(rowByTitle(account, 'Use a code from your other device')).click())
    const code = mount(requiredTestValue(mocks.sheets.at(-1)).render(() => {}))
    expect(requiredTestValue(code.querySelector<HTMLElement>('h3')).textContent).toBe('Add this device')

    mocks.config = null
    const off = mount(<Settings page="account" />)
    expect(titles(section(off, 'Account'))).toEqual([
      'Create passkey profile',
      'Sign in with passkey',
      'Use a code from your other device',
    ])
  })

  it('"Sign in" after the server ended the session asks which way; the passkey is one tap on it', async () => {
    mocks.sync = {
      status: 'auth',
      offline: false,
      pending: true,
      auth: true,
      lastError: { status: 401 },
      lastSynced: 0,
      server: null,
    }
    const page = mount(<Settings page="account" />)
    const row = rowByTitle(section(page, 'Server & sync'), 'Sign in')
    expect(row).toBeTruthy()
    void interact(() => requiredTestValue(row).click())
    expect(mocks.passkeyLogin).not.toHaveBeenCalled()
    const sheet = mount(requiredTestValue(mocks.sheets.at(-1)).render(() => {}))
    const passkey = [...sheet.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Sign in with passkey')
    await interactAsync(async () => {
      requiredTestValue(passkey).click()
    })
    expect(mocks.passkeyLogin).toHaveBeenCalledTimes(1)
  })
})
