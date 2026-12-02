/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact } from '../test-mount.ts'
import { button, buttons, mount, mountSheet, unmountAll, type CaughtSheet } from './login/login.test-util.tsx'

/* "Lost access?" on the sign-in screen (#584): what to try when no device signs you in, in order,
   and "I have a code", which redeems a recovery code like a device link. */
const mocks = vi.hoisted(() => {
  const state = {
    webauthn: true,
    config: null as null | { password_login: boolean },
    sheets: [] as CaughtSheet[],
    redeem: null as null | boolean,
    snapshot: () => ({
      config: state.config,
      S: {} as import('../lib/domain-types.ts').AppState,
      user: null,
      linkCode: null,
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
  createPasskey: vi.fn(),
}))
vi.mock('../lib/demo.ts', () => ({ DEMO: false, REPO: 'https://example.invalid' }))
vi.mock('../components/passkeys/device-link-redeem.ts', () => ({
  openDeviceLinkRedeem: vi.fn(() => {
    mocks.redeem = true
  }),
}))

const { default: Login } = await import('./Login.solid.tsx')
const { LostAccessSheet } = await import('../components/LostAccess.solid.tsx')

beforeEach(() => {
  mocks.webauthn = true
  mocks.config = null
  mocks.sheets.length = 0
  mocks.redeem = null
})
afterEach(unmountAll)

describe('Login: Lost access?', () => {
  it('sits under the code button where passkeys work, and opens the steps', () => {
    const page = mount(() => <Login />)
    const all = buttons(page)
    expect(all.indexOf('Lost access?')).toBe(all.indexOf('Use a code from your other device') + 1)
    interact(() => requiredTestValue(button(page, 'Lost access?')).click())
    expect(mocks.sheets).toHaveLength(1)
    expect(requiredTestValue(mountSheet(mocks.sheets[0]).querySelector('h3')).textContent).toBe('Lost access?')
  })
  it('is there on a password-only browser too', () => {
    mocks.webauthn = false
    mocks.config = { password_login: true }
    const page = mount(() => <Login />)
    expect(button(page, 'Lost access?')).toBeTruthy()
  })
})

describe('LostAccessSheet', () => {
  it('lists the ways back in, in order, with the server command, and no em dash', () => {
    const close = vi.fn()
    const host = mount(() => <LostAccessSheet close={close} />)
    const text = host.textContent
    const order = [
      'Your passkey may be synced',
      'Another device still signed in?',
      'Ask your admin',
      'Running the server yourself?',
    ].map((s) => text.indexOf(s))
    expect(order.every((i) => i >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(text).toContain('docker compose exec api node recover.js')
    expect(text).not.toMatch(/—/)
  })
  it('"I have a code" opens the redemption a device link has', () => {
    const close = vi.fn()
    const host = mount(() => <LostAccessSheet close={close} />)
    interact(() => requiredTestValue(button(host, 'I have a code')).click())
    expect(close).toHaveBeenCalled()
    expect(mocks.redeem).toBe(true)
  })
})
