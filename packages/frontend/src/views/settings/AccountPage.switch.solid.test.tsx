/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Account when the account changes under it (migration-plan.md, D1): a reply that arrives
// late is never drawn or acted on for the new account, and no action reaches the wrong one. Each case
// leans on one protection; each was checked to fail with that protection taken out. The network and
// prompts are stand-ins with made-up credentials.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { accountScope } from '../../data/account-auth.solid.ts'
import {
  click,
  mount,
  net,
  resetAccount,
  rowTitled,
  settle,
  tapRow,
  topSheet,
  unmountAll,
  type Proof,
} from '../../components/account/account.test-util.tsx'
import { ProveOwner } from '../../components/password/ProveOwner.solid.tsx'
import { DeviceLinkSheet } from '../../components/passkeys/DeviceLinkSheet.solid.tsx'
import { PasskeysSheet } from '../../components/passkeys/PasskeysSheet.solid.tsx'
import { loadPasswordSheets } from '../../components/password/password-sheets-lazy.ts'
import AccountPage from './AccountPage.solid.tsx'

vi.mock('../../lib/api.ts', async (orig) =>
  (await import('../../components/account/account-net.test-util.ts')).apiMock(await orig()),
)

const LIST = (name: string) => ({
  passkeys: [{ id: 'k-' + name, name, created: null, lastUsed: null, transports: [] }],
  password: false,
  lastWayIn: true,
})
const signOut = vi.fn(async () => ({ owed: false, count: 0 }))
const switchTo = async (id: string, name: string) => {
  useStore.setState({ user: { id, name } })
  await settle()
}
/** An answer the test hands over when it chooses. */
function later<T>(key: string) {
  let give = (_v: T) => {}
  net.answers[key] = () => new Promise<T>((r) => (give = r))
  return (v: T) => give(v)
}

beforeAll(() => loadPasswordSheets())
beforeEach(() => {
  resetAccount({ id: 'u1', name: 'Ana' })
  signOut.mockClear()
  useStore.setState({ signOut, keptChanges: async () => [] } as never)
  net.answers['GET /api/account/passkeys'] = LIST('Ana laptop')
  net.answers['GET /api/account/password'] = { set: false, passkeys: 1 }
})
afterEach(() => unmountAll())

describe('Settings → Account across an account change', () => {
  it('the page is drawn afresh for the new account, and the old one’s late list never shows', async () => {
    const give = later<object>('GET /api/account/passkeys')
    const host = mount(() => <AccountPage />)
    await settle()
    net.answers['GET /api/account/passkeys'] = LIST('Bea phone')
    await switchTo('u2', 'Bea')
    give(LIST('Ana laptop'))
    await settle()
    expect(rowTitled(host, 'Account ID')?.textContent).toContain('u2')
    expect(rowTitled(host, 'Account ID')?.textContent).not.toContain('u1')
    expect(rowTitled(host, 'Passkeys')?.textContent).toContain('1 passkey')
    await tapRow(host, 'Passkeys')
    const sheet = topSheet()
    await settle()
    expect(sheet.textContent).toContain('Bea phone')
    expect(sheet.textContent).not.toContain('Ana laptop')
  })

  // forAccount: the answer is checked against the account once it arrives.
  it('a passkey list that answers after another account signed in is never drawn', async () => {
    const give = later<object>('GET /api/account/passkeys')
    const scope = accountScope()
    const host = mount(() => <PasskeysSheet scope={scope} close={() => {}} changed={() => {}} />)
    await settle()
    await switchTo('u2', 'Bea')
    give(LIST('Ana laptop'))
    await settle()
    expect(host.textContent).not.toContain('Ana laptop')
  })

  // forAccount again, for a secret: a one-time code made for the account before is never shown.
  it('a code for another device that arrives after the switch is never shown', async () => {
    const give = later<object>('POST /api/account/device-link')
    const scope = accountScope()
    const host = mount(() => <DeviceLinkSheet scope={scope} close={() => {}} />)
    await settle()
    await click(host, 'Confirm with a passkey')
    expect(net.calls.at(-1)?.path).toBe('/api/account/device-link')
    await switchTo('u2', 'Bea')
    give({ code: 'OLDA-CCNT-CODE', expires: Date.now() + 600000 })
    await settle()
    expect(host.textContent).not.toContain('OLDA-CCNT-CODE')
  })

  // ProveOwner: a proof that comes back after the switch carries nothing.
  it('a passkey proof that comes back after the switch is not used', async () => {
    let answer = () => {}
    net.passkeyAssertion.mockImplementationOnce(
      () => new Promise<Proof>((r) => (answer = () => r({ cid: 'c1', credential: { id: 'k1' } }))),
    )
    const onProof = vi.fn()
    const scope = accountScope()
    const host = mount(() => <ProveOwner scope={scope} passkey onProof={onProof} />)
    await click(host, 'Confirm with a passkey')
    await switchTo('u2', 'Bea')
    answer()
    await settle()
    expect(onProof).not.toHaveBeenCalled()
  })

  // openAccountSheet (OwnSheet): the sheet goes with the account that opened it.
  it('a sheet opened for one account closes when another signs in', async () => {
    const host = mount(() => <AccountPage />)
    await settle()
    await tapRow(host, 'Passkeys')
    expect(useUI.getState().sheets).toHaveLength(1)
    const sheet = topSheet() // drawn, as the shell draws every open sheet
    await settle()
    expect(sheet.textContent).toContain('Ana laptop')
    await switchTo('u2', 'Bea')
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  // accountConfirm: a confirm left open does nothing for the next account.
  it('Sign out confirmed after another account signed in signs nobody out', async () => {
    const host = mount(() => <AccountPage />)
    await settle()
    await tapRow(host, 'Sign out')
    const sheet = topSheet()
    await switchTo('u2', 'Bea')
    await click(sheet, 'Sign out')
    expect(signOut).not.toHaveBeenCalled()
  })
})
