/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// "Delete my account" on screen, in Solid (was DeleteAccount.test.tsx, migration-plan.md, D1): the
// backup export is offered first, nothing goes on until the account's name is typed back, then the
// owner's proof (ProveOwner, the same step the other changes to a way in ask) carries the delete. The
// server's refusals are said in the UI. The API is a stand-in; what the sheet sends and says is the point.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { accountScope } from '../../data/account-auth.solid.ts'
import {
  alertText,
  button,
  byPlaceholder,
  click,
  fail,
  mount,
  named,
  net,
  resetAccount,
  settle,
  submit,
  topSheet,
  type,
  unmountAll,
} from './account.test-util.tsx'
import { DeleteAccountRow, DeleteAccountSheet } from './DeleteAccount.solid.tsx'
import { deleteAccountError } from './delete-account-core.ts'

vi.mock('../../lib/api.ts', async (orig) => (await import('./account-net.test-util.ts')).apiMock(await orig()))

const deleteAccount = vi.fn(async (_name: string, _proof?: Record<string, unknown>) => {})
const field = (host: ParentNode) => byPlaceholder(host, 'Account name')
const password = (host: ParentNode) => byPlaceholder(host, 'Current password')

beforeEach(() => {
  resetAccount({ id: 'u1', name: 'Mallory' })
  deleteAccount.mockReset().mockImplementation(async () => {})
  useStore.setState({ deleteAccount })
  net.answers['GET /api/account/passkeys'] = { passkeys: [{ id: 'k1' }], password: true, lastWayIn: false }
})
afterEach(() => unmountAll())

function sheet(props: { hasMedia?: boolean } = {}) {
  const p = {
    close: vi.fn(),
    exportBackup: vi.fn(),
    exportBackupZip: vi.fn(),
    done: vi.fn(),
    hasMedia: false,
    ...props,
  }
  const scope = accountScope()
  return { p, host: mount(() => <DeleteAccountSheet scope={scope} {...p} />) }
}
// Past the name: typed, and "Continue".
async function toProof(host: HTMLElement, name = 'Mallory') {
  await settle() // what can prove it, read as the sheet opens
  type(field(host), name)
  await submit(host)
}

describe('DeleteAccountSheet', () => {
  it('offers the backup export first: the JSON one, or the zip when there are photos and videos', async () => {
    const plain = sheet()
    await click(plain.host, 'Export backup (JSON)')
    expect(plain.p.exportBackup).toHaveBeenCalledTimes(1)
    expect(button(plain.host, 'Export with photos & videos (.zip)')).toBeUndefined()

    const media = sheet({ hasMedia: true })
    await click(media.host, 'Export with photos & videos (.zip)')
    expect(media.p.exportBackupZip).toHaveBeenCalledTimes(1)
  })

  it('goes nowhere until the account name is typed back', async () => {
    const { host } = sheet()
    await settle()
    expect(host.textContent).toContain('Type Mallory to confirm.')
    expect(button(host, 'Continue')?.disabled).toBe(true)
    type(field(host), 'mallory')
    expect(button(host, 'Continue')?.disabled).toBe(true)
    await submit(host)
    expect(host.textContent).not.toContain('First confirm that it is you.')
    type(field(host), 'Mallory ')
    expect(button(host, 'Continue')?.disabled).toBe(false)
    await submit(host)
    expect(host.textContent).toContain('First confirm that it is you.')
    expect(deleteAccount).not.toHaveBeenCalled() // the name alone deletes nothing
  })

  it('the passkey proves it and carries the delete; then it closes, says goodbye and hands over', async () => {
    const { p, host } = sheet()
    await toProof(host, ' Mallory')
    await click(host, 'Confirm with a passkey')
    expect(net.passkeyAssertion).toHaveBeenCalled()
    expect(deleteAccount).toHaveBeenCalledWith('Mallory', { cid: 'c1', credential: { id: 'k1' } })
    expect(p.close).toHaveBeenCalled()
    expect(p.done).toHaveBeenCalled()
    expect(net.toast).toHaveBeenCalledWith('Your account is gone. Thanks for every rep.')
  })

  it('or the current password, where it counts', async () => {
    const { host } = sheet()
    await toProof(host)
    type(password(host), 'correct horse battery staple')
    await submit(host)
    expect(deleteAccount).toHaveBeenCalledWith('Mallory', { current: 'correct horse battery staple' })
  })

  it('a dismissed prompt deletes nothing and is no error', async () => {
    net.passkeyAssertion.mockRejectedValueOnce(named('NotAllowedError'))
    const { p, host } = sheet()
    await toProof(host)
    await click(host, 'Confirm with a passkey')
    expect(deleteAccount).not.toHaveBeenCalled()
    expect(alertText(host)).toBeNull()
    expect(p.close).not.toHaveBeenCalled()
  })

  it('a wrong password is said, and nothing is gone', async () => {
    deleteAccount.mockRejectedValue(fail(403, { error: 'your current password is not right', code: 'current-wrong' }))
    const { p, host } = sheet()
    await toProof(host)
    type(password(host), 'nope nope nope')
    await submit(host)
    expect(alertText(host)).toBe('Your current password is not right.')
    expect(p.close).not.toHaveBeenCalled()
    expect(p.done).not.toHaveBeenCalled()
  })

  it('the last admin hears why, and the sheet stays open', async () => {
    deleteAccount.mockRejectedValue(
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
    net.answers['GET /api/account/passkeys'] = { passkeys: [{ id: 'k1' }], password: true, deleteBlocked: 'last-admin' }
    const { p, host } = sheet()
    await settle()
    expect(alertText(host)).toBe(
      'You’re the only admin here, and other profiles still use this server. Make someone else an admin first.',
    )
    expect(host.querySelector('#delete-account-name')).toBeNull()
    expect([...host.querySelectorAll('button')].map((b) => b.textContent.trim())).not.toContain('Continue')
    expect(net.passkeyAssertion).not.toHaveBeenCalled()
    expect(deleteAccount).not.toHaveBeenCalled()
    expect(p.close).not.toHaveBeenCalled()
  })

  it('deletes nothing once another account is signed in here, even with the proof in hand', async () => {
    const { p, host } = sheet()
    await toProof(host)
    type(password(host), 'correct horse battery staple')
    useStore.setState({ user: { id: 'u2', name: 'Mallory' } })
    await settle()
    await submit(host)
    expect(deleteAccount).not.toHaveBeenCalled()
    expect(p.done).not.toHaveBeenCalled()
  })
})

describe('deleteAccountError', () => {
  it('words each refusal, and anything else as nothing removed', () => {
    expect(deleteAccountError(fail(400, { code: 'confirm-name' }))).toBe('That is not your account name.')
    expect(deleteAccountError(fail(409, { code: 'last-admin' }))).toMatch(/only admin/)
    expect(deleteAccountError(fail(403, { code: 'passkey' }))).toBe('Your passkey could not be confirmed.')
    expect(deleteAccountError(named('SecurityError'))).toBe('Your passkey could not be confirmed.')
    expect(deleteAccountError(fail(500, {}))).toBe('Couldn’t delete the account. Nothing was removed.')
    expect(deleteAccountError(new TypeError('Failed to fetch'))).toBe(
      'Couldn’t delete the account. Nothing was removed.',
    )
  })
})

describe('DeleteAccountRow', () => {
  it('opens the sheet with what Settings hands it', async () => {
    const exportBackup = vi.fn()
    const scope = accountScope()
    const host = mount(() => <DeleteAccountRow scope={scope} exportBackup={exportBackup} hasMedia={false} />)
    ;[...host.querySelectorAll<HTMLElement>('.lrow')].find((b) => b.textContent.includes('Delete my account'))?.click()
    expect(useUI.getState().sheets).toHaveLength(1)
    const inner = topSheet()
    await click(inner, 'Export backup (JSON)')
    expect(exportBackup).toHaveBeenCalled()
  })
})
