/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact } from '../test-mount.ts'
import { button, buttons, mount, mountSheet, unmountAll, type CaughtSheet } from './login/login.test-util.tsx'
import Login from './Login.solid.tsx'

/* The sign-in screen with password sign-in (#118). Only an instance that advertises
   `password_login` shows any of it; there, a browser without passkey support finally has a way
   in instead of being told to stay local, and creating a profile can use a password. */
const mocks = vi.hoisted(() => {
  const state = {
    webauthn: true,
    config: null as null | { password_login: boolean; allow_guest?: boolean; invite_only?: boolean },
    sheets: [] as CaughtSheet[],
    redeem: null as null | boolean,
    snapshot: () => ({
      config: state.config,
      S: {} as import('../lib/domain-types.ts').AppState,
      setUser: vi.fn(),
      adoptProfile: vi.fn(),
      setGuest: vi.fn(),
      loadConfig: vi.fn(async () => state.config),
      pushState: vi.fn(),
      pullState: vi.fn(),
    }),
  }
  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = Object.assign(() => mocks.snapshot(), {
    getState: mocks.snapshot,
    select:
      <T,>(selector: (state: ReturnType<typeof mocks.snapshot>) => T) =>
      () =>
        selector(mocks.snapshot()),
  })
  return { useStore, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({
    toast: vi.fn(),
    openSheet: (render: CaughtSheet['render'], opts?: { view?: CaughtSheet['view'] }) => {
      mocks.sheets.push({ render, view: opts?.view })
      return {}
    },
  })
  const useUI = Object.assign(() => snap(), { getState: snap })
  return { useUI }
})
vi.mock('../lib/api.ts', () => ({
  webauthnOK: () => mocks.webauthn,
  passkeyLogin: vi.fn(),
  passkeyRegister: vi.fn(),
  passkeyError: vi.fn(),
  BIO: 'your fingerprint',
  bio: () => 'your fingerprint',
  api: vi.fn(),
  passkeyAssertion: vi.fn(),
  passwordLogin: vi.fn(),
  passwordRegister: vi.fn(),
  passwordResetRedeem: vi.fn(),
}))
vi.mock('../lib/demo.ts', () => ({ DEMO: false, REPO: 'https://example.invalid' }))

beforeEach(() => {
  mocks.webauthn = true
  mocks.config = null
  mocks.sheets.length = 0
  mocks.redeem = null
})
afterEach(unmountAll)

describe('Login with password sign-in', () => {
  it('an instance without it looks exactly as before', () => {
    const page = mount(() => <Login />)
    expect(buttons(page)).not.toContain('Sign in with password')
    expect(page.textContent).toContain('Passkeys use your fingerprint. No passwords to remember.')
    mocks.webauthn = false
    const noPasskeys = mount(() => <Login />)
    expect(noPasskeys.textContent).toContain(
      "This browser doesn't do passkeys, but you can still use RepLedger locally on this device.",
    )
    expect(buttons(noPasskeys)).not.toContain('Sign in with password')
  })

  it('next to passkeys it is a second button, and the footer no longer says "no passwords"', () => {
    mocks.config = { password_login: true, allow_guest: true }
    const page = mount(() => <Login />)
    expect(buttons(page).slice(0, 3)).toEqual(['Sign in with passkey', 'Sign in with password', 'Create new profile'])
    expect(page.textContent).toContain('Passkeys use your fingerprint. A password works too, where passkeys do not.')
    interact(() => requiredTestValue(button(page, 'Sign in with password')).click())
    const sheet = mountSheet(mocks.sheets[0])
    expect(requiredTestValue(sheet.querySelector<HTMLElement>('h3')).textContent).toBe('Sign in with password')
    expect(sheet.querySelector<HTMLInputElement>('input[autocomplete="current-password"]')).toBeTruthy()
  })

  it('a browser without passkeys gets a way in instead of "stay local"', () => {
    mocks.webauthn = false
    mocks.config = { password_login: true, allow_guest: false }
    const page = mount(() => <Login />)
    expect(page.textContent).toContain(
      "This browser doesn't support passkeys. Sign in with your name and password instead.",
    )
    expect(page.textContent).not.toContain('Try a browser or device with passkey support.')
    expect(buttons(page)).toEqual(['Sign in with password', 'Create new profile', 'Lost access?'])
    // Creating a profile here can only mean a password: no passkey/password choice to make.
    interact(() => requiredTestValue(button(page, 'Create new profile')).click())
    const sheet = mountSheet(mocks.sheets[0])
    expect(sheet.querySelector<HTMLElement>('.seg')).toBeNull()
    expect(sheet.querySelector<HTMLInputElement>('input[placeholder="Repeat the password"]')).toBeTruthy()
    expect(buttons(sheet)).toContain('Create profile')
  })

  it('where both work, creating a profile starts on the passkey and switches to a password', () => {
    mocks.config = { password_login: true, invite_only: true }
    const page = mount(() => <Login />)
    interact(() => requiredTestValue(button(page, 'Create new profile')).click())
    const sheet = mountSheet(mocks.sheets[0])
    expect(buttons(sheet)).toContain('Create passkey')
    interact(() => requiredTestValue(button(sheet, 'Password')).click())
    expect(buttons(sheet)).toContain('Create profile')
    expect(sheet.querySelector<HTMLInputElement>('input[placeholder="Invite code"]')).toBeTruthy()
    expect(sheet.querySelector<HTMLInputElement>('input[autocomplete="new-password"]')).toBeTruthy()
  })
})
