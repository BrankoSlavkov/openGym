/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact } from '../test-mount.ts'
import { button, buttons, mount, unmountAll, type CaughtSheet } from './login/login.test-util.tsx'
import { startWebSignIn, takeOidcReturn } from '../lib/oidc.ts'
import Login from './Login.solid.tsx'

/* The sign-in screen with an identity provider (OIDC, #130): the provider button comes first
   where the server offers it, OIDC_ONLY leaves it alone (passkeys tucked away for admins), and a
   refusal on the way back is said on the screen. */
const mocks = vi.hoisted(() => {
  const state = {
    webauthn: true,
    config: null as null | { oidc: { label: string; only?: boolean }; allow_guest?: boolean },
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
vi.mock('../lib/oidc.ts', async (orig) => ({
  ...(await orig<typeof import('../lib/oidc.ts')>()),
  startWebSignIn: vi.fn(),
}))

beforeEach(() => {
  mocks.webauthn = true
  mocks.config = null
  mocks.sheets.length = 0
  mocks.redeem = null
})
afterEach(unmountAll)

describe('Login with an identity provider', () => {
  it('no oidc in the config: no provider button', () => {
    const page = mount(() => <Login />)
    expect(buttons(page).some((b) => /Sign in with (?!passkey)/.test(b))).toBe(false)
  })

  it('offers the provider first, passkeys still there, and leaves for it on a tap', () => {
    mocks.config = { oidc: { label: 'Authentik' } }
    const page = mount(() => <Login />)
    const all = buttons(page)
    expect(all[0]).toBe('Sign in with Authentik')
    expect(all).toContain('Sign in with passkey')
    expect(all).toContain('Create new profile')
    interact(() => requiredTestValue(button(page, 'Sign in with Authentik')).click())
    expect(startWebSignIn).toHaveBeenCalled()
    expect(buttons(page)[0]).toBe('Off to Authentik…')
  })

  it('OIDC_ONLY: only the provider, no profile creation, the admin passkey one tap away', () => {
    mocks.config = { oidc: { label: 'VoidAuth', only: true }, allow_guest: false }
    const page = mount(() => <Login />)
    expect(buttons(page)).toEqual(['Sign in with VoidAuth', 'Admin? Use your passkey'])
    interact(() => requiredTestValue(button(page, 'Admin? Use your passkey')).click())
    expect(buttons(page)).toContain('Sign in with passkey')
    expect(page.textContent).not.toContain('Create new profile')
  })

  it('a browser without passkeys still gets the provider, without the "no way in" note', () => {
    mocks.webauthn = false
    mocks.config = { oidc: { label: 'Keycloak' }, allow_guest: false }
    const page = mount(() => <Login />)
    expect(buttons(page)).toContain('Sign in with Keycloak')
    expect(page.textContent).not.toContain('requires an account')
  })

  it('says why the provider sign-in was refused, but not for a cancel', () => {
    mocks.config = { oidc: { label: 'Pocket ID' } }
    takeOidcReturn(
      { search: '?oidc-error=group', hash: '#/', pathname: '/' },
      { state: null, replaceState(this: void) {} },
    )
    const page = mount(() => <Login />)
    expect(requiredTestValue(page.querySelector<HTMLElement>('[role=alert]')).textContent).toContain(
      'Pocket ID let you in, but this server only takes certain groups',
    )
    takeOidcReturn(
      { search: '?oidc-error=cancelled', hash: '#/', pathname: '/' },
      { state: null, replaceState(this: void) {} },
    )
    const again = mount(() => <Login />)
    expect(again.querySelector<HTMLElement>('[role=alert]')).toBe(null)
  })
})
