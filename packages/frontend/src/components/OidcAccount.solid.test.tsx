/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import type { Element as SolidElement } from 'solid-js'
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

/* Settings → Account → "Sign in with {provider}" (#130): linking asks the usual proof and then
   goes to the provider; unlinking is never offered when the provider is the last way in; a linked
   profile can confirm a change with a fresh provider sign-in, and a stale one goes to get it. */
const mocks = vi.hoisted(() => {
  const m = {
    user: { id: 'u', name: 'Bo' } as import('../store/useStore.ts').StoreUser,
    config: { oidc: { label: 'Authentik' } } as { oidc?: { label: string } },
    sheets: [] as ((close: () => void) => SolidElement)[],
    toasts: [] as string[],
    api: vi.fn<(path: string, opts?: { body?: string }) => Promise<unknown>>(),

    snapshot: () => ({ user: m.user, config: m.config }),
  }

  return m
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (sel?: (state: ReturnType<typeof mocks.snapshot>) => unknown) =>
    sel ? sel(mocks.snapshot()) : mocks.snapshot()
  useStore.getState = mocks.snapshot
  useStore.select = (selector: Parameters<typeof useStore>[0]) => () => useStore(selector)
  useStore.subscribe = () => () => {}
  return { useStore, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({
    toast: (t: string) => mocks.toasts.push(t),
    openSheet: (_render: unknown, opts: { view?: (close: () => void) => SolidElement }) => {
      mocks.sheets.push(requiredTestValue(opts.view))
      return {}
    },
  })
  const useUI = (sel?: (state: ReturnType<typeof snap>) => unknown) => (sel ? sel(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../lib/api.ts', () => ({
  api: (...a: Parameters<NonNullable<typeof mocks.api>>) => mocks.api(...a),
  webauthnOK: () => true,
  passkeyAssertion: vi.fn(async () => ({ cid: 'c', credential: { id: 'k' } })),
  passwordLogin: vi.fn(),
  passwordRegister: vi.fn(),
  passwordResetRedeem: vi.fn(),
}))
vi.mock('../lib/oidc.ts', async (orig) => ({
  ...(await orig<typeof import('../lib/oidc.ts')>()),
  startWebSignIn: vi.fn(),
}))
vi.mock('../sheets.tsx', () => ({ askAddDeviceData: vi.fn() }))

import OidcRow from './OidcAccount.solid.tsx'
import OidcSheet from './OidcSheet.solid.tsx'
import { startWebSignIn } from '../lib/oidc.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

const mounted: { root: TestRoot; host: HTMLDivElement }[] = []
function mount(el: () => SolidElement) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push({ root, host })
  interact(() => root.render(el))
  return host
}
const button = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent === text)
const flush = () =>
  interactAsync(async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve()
  })
beforeEach(() => {
  mocks.api.mockReset()
  mocks.user = { id: 'u', name: 'Bo' }
  mocks.config = { oidc: { label: 'Authentik' } }
  mocks.sheets.length = 0
  mocks.toasts.length = 0
  vi.mocked(startWebSignIn).mockClear()
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach(({ root, host }) => {
      root.unmount()
      host.remove()
    })
  })
})

describe('OidcAccount', () => {
  it('nothing without OIDC on the server', () => {
    mocks.config = {}
    expect(mount(() => <OidcRow state={{ passkeys: [] }} />).textContent).toBe('')
  })

  it('links: the passkey proof, then off to the ticket the server gave', async () => {
    mocks.api.mockImplementation(async () => ({ url: '/api/oidc/start?mode=link&ticket=T' }))
    const row = mount(() => <OidcRow state={{ passkeys: [{ id: 'k' }], password: false }} />)
    expect(row.textContent).toContain('Not linked yet.')
    interact(() =>
      requiredTestValue(
        [...row.querySelectorAll('button')].find((element) => element.textContent.includes('Sign in with Authentik')),
      ).click(),
    )
    const sheet = mount(() => requiredTestValue(mocks.sheets.at(-1))(() => {}))
    await vi.dynamicImportSettled()
    await flush()
    await interactAsync(async () => requiredTestValue(button(sheet, 'Confirm with a passkey')).click())
    await flush()
    expect(mocks.api).toHaveBeenCalledWith('/api/oidc/link', expect.objectContaining({ method: 'POST' }))
    expect(
      JSON.parse(requiredTestValue(requiredTestValue(requiredTestValue(mocks.api).mock.calls[0][1]).body)).cid,
    ).toBe('c')
    expect(startWebSignIn).toHaveBeenCalledWith('/api/oidc/start?mode=link&ticket=T')
  })

  it('the last way in: no unlink button, just why', () => {
    mocks.user = { id: 'u', name: 'Bo', oidc: true }
    const sheet = mount(() => (
      <OidcSheet close={vi.fn()} linked label="Authentik" state={{ passkeys: [], password: false }} />
    ))
    expect(sheet.textContent).toContain('Authentik is the only way into this profile')
    expect(button(sheet, 'Confirm with Authentik')).toBeUndefined()
  })

  it('unlink with a fresh provider sign-in; a stale one goes to the provider first', async () => {
    mocks.user = { id: 'u', name: 'Bo', oidc: true }
    mocks.api.mockImplementation(async () => {
      throw Object.assign(new Error('x'), { status: 403, data: { code: 'reauth-required' } })
    })
    const close = vi.fn()
    const sheet = mount(() => (
      <OidcSheet close={close} linked label="Authentik" state={{ passkeys: [{ id: 'k' }], password: false }} />
    ))
    await interactAsync(async () => requiredTestValue(button(sheet, 'Confirm with Authentik')).click())
    await flush()
    expect(
      JSON.parse(requiredTestValue(requiredTestValue(requiredTestValue(mocks.api).mock.calls[0][1]).body)),
    ).toEqual({ provider: true })
    expect(startWebSignIn).toHaveBeenCalledWith('reauth')
    mocks.api.mockImplementation(async () => ({ ok: true }))
    const unlinked = vi.fn()
    const again = mount(() => (
      <OidcSheet close={close} linked label="Authentik" state={{ passkeys: [{ id: 'k' }] }} unlinked={unlinked} />
    ))
    await interactAsync(async () => requiredTestValue(button(again, 'Confirm with Authentik')).click())
    await flush()
    expect(mocks.api).toHaveBeenCalledWith('/api/oidc/unlink', expect.anything())
    expect(unlinked).toHaveBeenCalled()
    expect(mocks.toasts.at(-1)).toContain('Unlinked')
  })
})
