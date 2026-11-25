import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DeleteAccountSheet, DeleteAccountRow, deleteAccountError } from './DeleteAccount.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


/* "Delete my account" on screen: the backup export is offered first, nothing goes on until the
   account's name is typed back, then the owner's proof (ProveOwner, the same step the other
   changes to a way in ask) carries the delete. The server's refusals are said in the UI. The store and the API are stand-ins; what the sheet sends and says is the point. */
const mocks = vi.hoisted(() => {
  const state = { lock: 'set', sheets: [] as { render: (close: () => void) => React.ReactNode; opts?: import('../store/useUI.ts').SheetOptions }[], webauthn: true, proofs: { passkeys: [{ id: 'k1' }], password: true } as { passkeys: { id: string }[]; password: boolean; deleteBlocked?: string } ,
toast: vi.fn(),
deleteAccount: vi.fn(async () => {}),
passkeyAssertion: vi.fn(async () => ({ cid: 'c1', credential: { id: 'k1' } })),
api: vi.fn(async (path) => {
    if (path === '/api/account/passkeys') return state.proofs
    return {}
  }),
snapshot: () => ({ user: { id: 'u1', name: 'Mallory' }, deleteAccount: state.deleteAccount }),
deviceLock: vi.fn(async () => state.lock),
confirmDeviceOwner: vi.fn(async () => 'ok'),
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
    toast: (...a: Parameters<NonNullable<typeof mocks.toast>>) => mocks.toast(...a),
    openSheet: (render: (close: () => void) => React.ReactNode, opts?: import('../store/useUI.ts').SheetOptions) => {
      mocks.sheets.push({ render, opts })
      return {}
    },
  })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../lib/api.ts', () => ({
  api: (...a: Parameters<NonNullable<typeof mocks.api>>) => mocks.api(...a),
  webauthnOK: () => mocks.webauthn,
  passkeyAssertion: (...a: Parameters<NonNullable<typeof mocks.passkeyAssertion>>) => mocks.passkeyAssertion(...a),
  passwordLogin: vi.fn(),
  passwordRegister: vi.fn(),
  passwordResetRedeem: vi.fn(),
}))
vi.mock('../sheets.tsx', () => ({ askAddDeviceData: vi.fn() }))

const fail = (status: string|number, data: { error?: string; code?: string }) => Object.assign(new Error(data?.error || 'HTTP ' + status), { status, data })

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
function type(el: HTMLInputElement|null, value: string) {
  interact(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set).call(el, value)
    ;requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const button = (host: HTMLDivElement, text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text)
const submit = async (host: ParentNode) => {
  interact(() => {
    $<HTMLFormElement>(host, 'form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  await settle()
}
const alertText = (host: HTMLDivElement) => host.querySelector<HTMLElement>('[role="alert"]')?.textContent || null
const field = (host: HTMLDivElement) => host.querySelector<HTMLInputElement>('input[placeholder="Account name"]')
const password = (host: HTMLDivElement) => host.querySelector<HTMLInputElement>('input[placeholder="Current password"]')
// Past the name: typed, and "Continue".
async function toProof(host: HTMLDivElement, name = 'Mallory') {
  await settle() // what can prove it, read as the sheet opens
  type(field(host), name)
  await submit(host)
}

function sheet(props = {}) {
  const p = {
    close: vi.fn(),
    exportBackup: vi.fn(),
    exportBackupZip: vi.fn(),
    done: vi.fn(),
    hasMedia: false,
    ...props,
  }
  return { p, host: mount(<DeleteAccountSheet {...p} />) }
}

beforeEach(() => {
  mocks.webauthn = true
  mocks.proofs = { passkeys: [{ id: 'k1' }], password: true }
  mocks.api.mockClear()
  mocks.lock = 'set'
  mocks.deviceLock.mockClear()
  mocks.confirmDeviceOwner.mockReset()
  mocks.confirmDeviceOwner.mockImplementation(async () => 'ok')
  mocks.passkeyAssertion.mockClear()
  mocks.sheets.length = 0
  mocks.toast.mockClear()
  mocks.deleteAccount.mockReset()
  mocks.deleteAccount.mockImplementation(async () => {})
})
afterEach(() => {
  for (const { root, host } of mounted.splice(0)) {
    void interact(() => root.unmount())
    host.remove()
  }
})

describe('DeleteAccountSheet', () => {
  it('offers the backup export first: the JSON one, or the zip when there are photos and videos', () => {
    const plain = sheet()
    void interact(() => requiredTestValue(button(plain.host, 'Export backup (JSON)')).click())
    expect(plain.p.exportBackup).toHaveBeenCalledTimes(1)
    expect(button(plain.host, 'Export with photos & videos (.zip)')).toBeUndefined()

    const media = sheet({ hasMedia: true })
    void interact(() => requiredTestValue(button(media.host, 'Export with photos & videos (.zip)')).click())
    expect(media.p.exportBackupZip).toHaveBeenCalledTimes(1)
  })

  it('goes nowhere until the account name is typed back', async () => {
    const { host } = sheet()
    await settle()
    expect(host.textContent).toContain('Type Mallory to confirm.')
    expect(requiredTestValue(button(host, 'Continue')).disabled).toBe(true)
    type(field(host), 'mallory')
    expect(requiredTestValue(button(host, 'Continue')).disabled).toBe(true)
    await submit(host)
    expect(host.textContent).not.toContain('First confirm that it is you.')
    type(field(host), 'Mallory ')
    expect(requiredTestValue(button(host, 'Continue')).disabled).toBe(false)
    await submit(host)
    expect(host.textContent).toContain('First confirm that it is you.')
    expect(mocks.deleteAccount).not.toHaveBeenCalled() // the name alone deletes nothing
  })

  it('the passkey proves it and carries the delete; then it closes, says goodbye and hands over', async () => {
    const { p, host } = sheet()
    await toProof(host, ' Mallory')
    await interactAsync(async () => {
      requiredTestValue(button(host, 'Confirm with a passkey')).click()
    })
    await settle()
    expect(mocks.passkeyAssertion).toHaveBeenCalled()
    expect(mocks.deleteAccount).toHaveBeenCalledWith('Mallory', { cid: 'c1', credential: { id: 'k1' } })
    expect(p.close).toHaveBeenCalled()
    expect(p.done).toHaveBeenCalled()
    expect(mocks.toast).toHaveBeenCalledWith('Your account is gone. Thanks for every rep.')
  })

  it('or the current password, where it counts', async () => {
    const { host } = sheet()
    await toProof(host)
    type(password(host), 'correct horse battery staple')
    await submit(host)
    expect(mocks.deleteAccount).toHaveBeenCalledWith('Mallory', { current: 'correct horse battery staple' })
  })

  it('a wrong password is said, and nothing is gone', async () => {
    mocks.deleteAccount.mockRejectedValue(
      fail(403, { error: 'your current password is not right', code: 'current-wrong' }),
    )
    const { p, host } = sheet()
    await toProof(host)
    type(password(host), 'nope nope nope')
    await submit(host)
    expect(alertText(host)).toBe('Your current password is not right.')
    expect(p.close).not.toHaveBeenCalled()
    expect(p.done).not.toHaveBeenCalled()
  })

  it('the last admin hears why, and the sheet stays open', async () => {
    mocks.deleteAccount.mockRejectedValue(
      fail(409, { error: 'the last admin cannot leave while other profiles remain', code: 'last-admin' }),
    )
    const { p, host } = sheet()
    await toProof(host)
    type(password(host), 'correct horse battery staple')
    await submit(host)
    expect(alertText(host)).toBe(
      'You’re the only admin here, and other profiles still use this server. Make someone else an admin first.',
    )
    expect(p.close).not.toHaveBeenCalled()
  })

  it('the last admin hears why before typing the name or answering a prompt (QA v1.4.2)', async () => {
    mocks.proofs = { passkeys: [{ id: 'k1' }], password: true, deleteBlocked: 'last-admin' }
    const { p, host } = sheet()
    await interactAsync(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(alertText(host)).toBe(
      'You’re the only admin here, and other profiles still use this server. Make someone else an admin first.',
    )
    expect(host.querySelector<HTMLElement>('#delete-account-name')).toBeNull()
    expect([...host.querySelectorAll('button')].map((b) => b.textContent)).not.toContain('Continue')
    expect(mocks.passkeyAssertion).not.toHaveBeenCalled()
    expect(mocks.deleteAccount).not.toHaveBeenCalled()
    expect(p.close).not.toHaveBeenCalled()
  })
})

describe('deleteAccountError', () => {
  it('words each refusal, and anything else as nothing removed', () => {
    expect(deleteAccountError(fail(400, { code: 'confirm-name' }))).toBe('That is not your account name.')
    expect(deleteAccountError(fail(409, { code: 'last-admin' }))).toMatch(/only admin/)
    expect(deleteAccountError(fail(403, { code: 'passkey' }))).toBe('Your passkey could not be confirmed.')
    expect(deleteAccountError(Object.assign(new Error('x'), { name: 'SecurityError' }))).toBe(
      'Your passkey could not be confirmed.',
    )
    expect(deleteAccountError(fail(500, {}))).toBe('Couldn’t delete the account. Nothing was removed.')
    expect(deleteAccountError(new TypeError('Failed to fetch'))).toBe(
      'Couldn’t delete the account. Nothing was removed.',
    )
  })
})

describe('DeleteAccountRow', () => {
  it('opens the sheet with what Settings hands it', () => {
    const exportBackup = vi.fn()
    const host = mount(<DeleteAccountRow exportBackup={exportBackup} hasMedia={false} />)
    interact(() => requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.includes('Delete my account'))).click())
    expect(mocks.sheets).toHaveLength(1)
    const inner = mount(mocks.sheets[0].render(() => {}))
    void interact(() => requiredTestValue(button(inner, 'Export backup (JSON)')).click())
    expect(exportBackup).toHaveBeenCalled()
  })
})
