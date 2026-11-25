import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Login from './Login.tsx'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

/* The sign-in screen with password sign-in (#118). Only an instance that advertises
   `password_login` shows any of it; there, a browser without passkey support finally has a way
   in instead of being told to stay local, and creating a profile can use a password. */
const mocks = vi.hoisted(() => {
  const state = { webauthn: true, config: null as null | { password_login: boolean; allow_guest: boolean; } | { password_login: boolean; invite_only: boolean; }, sheets: [] as import('../store/useUI.ts').SheetEntry['render'][] ,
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
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({
    toast: vi.fn(),
    openSheet: (render: import('../store/useUI.ts').SheetEntry['render']) => {
      mocks.sheets.push(render)
      return {}
    },
  })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../lib/api.ts', () => ({
  webauthnOK: () => mocks.webauthn,
  passkeyLogin: vi.fn(),
  passkeyRegister: vi.fn(),
  BIO: 'your fingerprint',
  bio: () => 'your fingerprint',
  api: vi.fn(),
  passkeyAssertion: vi.fn(),
  passwordLogin: vi.fn(),
  passwordRegister: vi.fn(),
  passwordResetRedeem: vi.fn(),
}))
vi.mock('../lib/demo.ts', () => ({ DEMO: false, REPO: 'https://example.invalid' }))
vi.mock('../sheets.tsx', () => ({ askAddDeviceData: vi.fn(), confirmSheet: vi.fn() }))

const mounted: { root: Root; host: HTMLDivElement }[] = []
function mount(el: React.ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push({ root, host })
  act(() => root.render(el))
  return host
}
const buttons = (host: HTMLDivElement) => [...host.querySelectorAll<HTMLButtonElement>('button')].map((b) => b.textContent)
const button = (host: HTMLDivElement, text: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === text)

beforeEach(() => {
  mocks.webauthn = true
  mocks.config = null
  mocks.sheets.length = 0
})
afterEach(() => {
  act(() => {
    mounted.splice(0).forEach(({ root, host }) => {
      root.unmount()
      host.remove()
    })
  })
})

describe('Login with password sign-in', () => {
  it('an instance without it looks exactly as before', () => {
    const page = mount(<Login />)
    expect(buttons(page)).not.toContain('Sign in with password')
    expect(page.textContent).toContain('Passkeys use your fingerprint. No passwords to remember.')
    mocks.webauthn = false
    const noPasskeys = mount(<Login />)
    expect(noPasskeys.textContent).toContain(
      "This browser doesn't do passkeys, but you can still use openGym locally on this device.",
    )
    expect(buttons(noPasskeys)).not.toContain('Sign in with password')
  })

  it('next to passkeys it is a second button, and the footer no longer says "no passwords"', () => {
    mocks.config = { password_login: true, allow_guest: true }
    const page = mount(<Login />)
    expect(buttons(page).slice(0, 3)).toEqual(['Sign in with passkey', 'Sign in with password', 'Create new profile'])
    expect(page.textContent).toContain('Passkeys use your fingerprint. A password works too, where passkeys do not.')
    void act(() => requiredTestValue(button(page, 'Sign in with password')).click())
    const sheet = mount(mocks.sheets[0](() => {}))
    expect(requiredTestValue(sheet.querySelector<HTMLElement>('h3')).textContent).toBe('Sign in with password')
    expect(sheet.querySelector<HTMLInputElement>('input[autocomplete="current-password"]')).toBeTruthy()
  })

  it('a browser without passkeys gets a way in instead of "stay local"', () => {
    mocks.webauthn = false
    mocks.config = { password_login: true, allow_guest: false }
    const page = mount(<Login />)
    expect(page.textContent).toContain(
      "This browser doesn't support passkeys. Sign in with your name and password instead.",
    )
    expect(page.textContent).not.toContain('Try a browser or device with passkey support.')
    expect(buttons(page)).toEqual(['Sign in with password', 'Create new profile', 'Lost access?'])
    // Creating a profile here can only mean a password: no passkey/password choice to make.
    void act(() => requiredTestValue(button(page, 'Create new profile')).click())
    const sheet = mount(mocks.sheets[0](() => {}))
    expect(sheet.querySelector<HTMLElement>('.seg')).toBeNull()
    expect(sheet.querySelector<HTMLInputElement>('input[placeholder="Repeat the password"]')).toBeTruthy()
    expect(buttons(sheet)).toContain('Create profile')
  })

  it('where both work, creating a profile starts on the passkey and switches to a password', () => {
    mocks.config = { password_login: true, invite_only: true }
    const page = mount(<Login />)
    void act(() => requiredTestValue(button(page, 'Create new profile')).click())
    const sheet = mount(mocks.sheets[0](() => {}))
    expect(buttons(sheet)).toContain('Create passkey')
    void act(() => requiredTestValue(button(sheet, 'Password')).click())
    expect(buttons(sheet)).toContain('Create profile')
    expect(sheet.querySelector<HTMLInputElement>('input[placeholder="Invite code"]')).toBeTruthy()
    expect(sheet.querySelector<HTMLInputElement>('input[autocomplete="new-password"]')).toBeTruthy()
  })
})
