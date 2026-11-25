import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Login from './Login.tsx'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

/* The sign-in screen's way in for a device whose person already has a profile elsewhere (#95):
   a code from the signed-in device gives this one a passkey of its own, instead of "Create new
   profile" making a second, empty one. Only where this browser can make a passkey. */
const mocks = vi.hoisted(() => {
  const state = { webauthn: true, config: null as null | { allow_guest: boolean; } | { password_login: boolean; }, sheets: [] as import('../store/useUI.ts').SheetEntry['render'][] ,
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
  createPasskey: vi.fn(),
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

describe('Login: a code from another device', () => {
  it('sits under the ways in where passkeys work, and opens the sheet that redeems a code', () => {
    mocks.config = { allow_guest: true }
    const page = mount(<Login />)
    const all = buttons(page)
    expect(all.indexOf('Use a code from your other device')).toBe(all.indexOf('Create new profile') + 1)
    void act(() => requiredTestValue(button(page, 'Use a code from your other device')).click())
    const sheet = mount(mocks.sheets[0](() => {}))
    expect(requiredTestValue(sheet.querySelector<HTMLElement>('h3')).textContent).toBe('Add this device')
    expect(sheet.querySelector<HTMLInputElement>('input[placeholder="Code from your other device"]')).toBeTruthy()
    // #551: a phone that keeps everything to itself has no code to give, and the sheet says so.
    expect(sheet.textContent).toContain('It only has one while it’s connected to this server')
  })

  it('is not offered in a browser that cannot make a passkey, with or without passwords', () => {
    mocks.webauthn = false
    expect(buttons(mount(<Login />))).not.toContain('Use a code from your other device')
    mocks.config = { password_login: true }
    expect(buttons(mount(<Login />))).not.toContain('Use a code from your other device')
  })
})
