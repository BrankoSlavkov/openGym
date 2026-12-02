/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// More than one passkey on a profile, and the one-time code that adds one on another device (#95), in
// Solid (were Passkeys.test.tsx, migration-plan.md, D1). The API and the prompts are stand-ins; what
// each step sends, when, and what it says back is the point.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { accountScope } from '../../data/account-auth.solid.ts'
import type { PasskeyList } from '../../generated/models/index.ts'
import {
  alertText,
  button,
  byPlaceholder,
  calls,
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
  unmountLast,
  type Proof,
} from '../account/account.test-util.tsx'
import { passkeyError, type PasskeyState } from './passkeys-core.ts'
import { PasskeysRow } from './PasskeysRows.solid.tsx'
import { PasskeysSheet } from './PasskeysSheet.solid.tsx'
import { DeviceLinkSheet } from './DeviceLinkSheet.solid.tsx'
import { DeviceLinkRedeemSheet } from './DeviceLinkRedeemSheet.solid.tsx'
import { loadDeviceLinkRedeem, openDeviceLinkRedeem } from './device-link-redeem.ts'

const mocks = vi.hoisted(() => ({
  copyText: vi.fn<(text: string) => Promise<boolean>>(async () => true),
  askAddDeviceData: vi.fn(async () => true),
}))
vi.mock('../../lib/api.ts', async (orig) => (await import('../account/account-net.test-util.ts')).apiMock(await orig()))
vi.mock('../../lib/clipboard.ts', () => ({ copyText: (t: string) => mocks.copyText(t) }))
vi.mock('../sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<object>()),
  askAddDeviceData: mocks.askAddDeviceData,
}))

const LIST: PasskeyState = {
  passkeys: [
    {
      id: 'k/1+',
      name: 'Laptop',
      created: new Date(2025, 8, 1, 12).toISOString(),
      lastUsed: new Date().toISOString(),
      transports: ['internal'],
    },
    { id: 'k2', name: null, created: null, lastUsed: null, transports: [] },
  ],
  password: false,
  lastWayIn: false,
}
const setUser = vi.fn()
const adoptProfile = vi.fn(async () => ({ adopted: true, added: false }))

beforeAll(() => loadDeviceLinkRedeem())
beforeEach(() => {
  resetAccount()
  mocks.copyText.mockClear()
  mocks.askAddDeviceData.mockClear()
  setUser.mockClear()
  adoptProfile.mockClear()
  useStore.setState({ setUser, adoptProfile, linkCode: null })
  net.passkeyAssertion.mockImplementation(async () => ({ cid: 'login-cid', credential: { id: 'k1' } }))
  net.createPasskey.mockImplementation(async () => ({ id: 'new-key', response: {} }))
})
afterEach(() => {
  vi.useRealTimers()
  unmountAll()
})

/** A passkey prompt that stays open until the test answers it, and says whether it was called off. */
function openPrompt() {
  const p = { signal: undefined as AbortSignal | undefined, answer: () => {} }
  net.passkeyAssertion.mockImplementationOnce(
    (opts) =>
      new Promise<Proof>((resolve) => {
        p.signal = opts?.signal
        p.answer = () => resolve({ cid: 'login-cid', credential: { id: 'k1' } })
      }),
  )
  return p
}
const listSheet = async (list: PasskeyList = LIST, changed = vi.fn()) => {
  net.answers['GET /api/account/passkeys'] = list
  const scope = accountScope()
  const host = mount(() => <PasskeysSheet scope={scope} close={() => {}} changed={changed} />)
  await settle()
  return host
}
const isOpen = (n: number) => useUI.getState().sheets.length === n

describe('passkeyError', () => {
  it('words this feature’s refusals, and hands the proof refusals to the password sheet’s wording', () => {
    expect(passkeyError(named('InvalidStateError'))).toBe('This device already has a passkey for this profile.')
    expect(passkeyError(fail(400, { code: 'link-invalid' }))).toMatch(/wrong, already used or expired/)
    expect(passkeyError(fail(409, { code: 'last-way-in' }))).toMatch(/only way in/)
    expect(passkeyError(fail(409, { code: 'passkey-limit' }))).toMatch(/as many passkeys/)
    expect(passkeyError(fail(403, { code: 'current-wrong' }))).toBe('Your current password is not right.')
    expect(passkeyError(fail(403, { code: 'passkey' }))).toBe('Your passkey could not be confirmed.')
  })
})

describe('Settings: the passkey list', () => {
  it('the row counts them, and says what none means', () => {
    const scope = accountScope()
    expect(mount(() => <PasskeysRow scope={scope} state={LIST} />).textContent).toContain('2 passkeys')
    const one = { ...LIST, passkeys: LIST.passkeys.slice(0, 1) }
    expect(mount(() => <PasskeysRow scope={scope} state={one} />).textContent).toContain('1 passkey')
    const none = { ...LIST, passkeys: [] }
    expect(mount(() => <PasskeysRow scope={scope} state={none} />).textContent).toMatch(/None yet/)
    expect(mount(() => <PasskeysRow scope={scope} state={null} />).textContent).toBe('')
  })

  it('lists each one by name or number, with when it was added and last used — the year only when it is not this one', async () => {
    const host = await listSheet()
    const rows = [...host.querySelectorAll<HTMLElement>('.lrow')].map((r) => r.textContent)
    expect(rows[0]).toMatch(/^Laptop/)
    expect(rows[0]).toMatch(/Added 1 Sept? 2025 · Last used \d+ \S+$/)
    expect(rows[0]).not.toContain(String(new Date().getFullYear()))
    expect(rows[1]).toBe('Passkey 2')
    expect(host.textContent).not.toMatch(/only way in/)
  })

  it('says why the only passkey stays, and its sheet offers no Remove', async () => {
    const host = await listSheet({ passkeys: LIST.passkeys.slice(0, 1), password: false, lastWayIn: true })
    expect(host.textContent).toMatch(/only way in/)
    host.querySelector<HTMLElement>('.lrow')?.click()
    await settle()
    const edit = topSheet()
    expect(button(edit, 'Remove passkey')).toBeUndefined()
    expect(edit.textContent).toMatch(/only way in/)
  })

  it('renames one', async () => {
    const changed = vi.fn()
    const host = await listSheet(LIST, changed)
    host.querySelector<HTMLElement>('.lrow')?.click()
    await settle()
    const edit = topSheet()
    expect(edit.querySelector('h3')?.textContent).toBe('Laptop')
    net.answers['POST /api/account/passkeys/rename'] = {
      ...LIST,
      passkeys: [{ ...LIST.passkeys[0], name: 'Work laptop' }, LIST.passkeys[1]],
    }
    type(byPlaceholder(edit, 'Name, e.g. Work laptop'), 'Work laptop')
    await submit(edit)
    expect(net.calls.at(-1)).toEqual({
      path: '/api/account/passkeys/rename',
      method: 'POST',
      body: { id: 'k/1+', name: 'Work laptop' },
    })
    expect(isOpen(0)).toBe(true)
    expect(changed).toHaveBeenCalledTimes(1)
    expect(host.textContent).toContain('Work laptop')
  })
})

/* Removing asks for the proof adding does (proveOwner in api/server.js), on the sheet that says what
   removing means: the tap that confirms it is the proof, and the proof goes with the removal and
   nothing else. */
describe('Settings: removing a passkey', () => {
  async function openRemove(list: PasskeyList = LIST) {
    const changed = vi.fn()
    const host = await listSheet(list, changed)
    host.querySelector<HTMLElement>('.lrow')?.click()
    await settle()
    const edit = topSheet()
    await click(edit, 'Remove passkey')
    return { host: topSheet(), changed }
  }
  const deletes = () => calls('DELETE')

  it('says sessions stay, sends nothing until the passkey confirms, then removes with that proof', async () => {
    const { host, changed } = await openRemove()
    expect(host.querySelector('h3')?.textContent).toBe('Remove this passkey?')
    expect(host.textContent).toContain('Laptop')
    expect(host.textContent).toMatch(/stays signed in. If it was lost, use Sign out everywhere/)
    expect(host.textContent).toContain('First confirm that it is you.')
    expect(byPlaceholder(host, 'Current password')).toBeNull()
    expect(deletes()).toEqual([])
    expect(button(host, 'Confirm with a passkey')?.className).toMatch(/\bdanger\b/)
    net.answers['DELETE /api/account/passkeys?id=k%2F1%2B'] = {
      ...LIST,
      passkeys: [LIST.passkeys[1]],
      lastWayIn: true,
    }
    await click(host, 'Confirm with a passkey')
    expect(net.passkeyAssertion).toHaveBeenCalledTimes(1)
    expect(deletes()).toEqual([
      {
        path: '/api/account/passkeys?id=k%2F1%2B',
        method: 'DELETE',
        body: { cid: 'login-cid', credential: { id: 'k1' } },
      },
    ])
    expect(isOpen(0)).toBe(true) // the removal and the passkey's own sheet both closed
    expect(changed).toHaveBeenCalledTimes(1)
    expect(net.toast).toHaveBeenCalledWith('Passkey removed')
  })

  it('takes the password where it counts, and says when it is missing or wrong', async () => {
    const { host } = await openRemove({ ...LIST, password: true })
    const pw = byPlaceholder(host, 'Current password')
    expect(pw?.getAttribute('autocomplete')).toBe('current-password')
    expect(button(host, 'Confirm with a passkey')?.className).toMatch(/\bdanger\b/)
    expect(button(host, 'Remove')?.className).toMatch(/\bdanger\b/)
    await submit(host)
    expect(alertText(host)).toBe('Enter your password.')
    expect(deletes()).toEqual([])
    net.answers['DELETE /api/account/passkeys?id=k%2F1%2B'] = fail(403, { code: 'current-wrong' })
    type(pw, 'not it')
    await submit(host)
    expect(deletes().at(-1)?.body).toEqual({ current: 'not it' })
    expect(alertText(host)).toBe('Your current password is not right.')
    expect(isOpen(2)).toBe(true)
    net.answers['DELETE /api/account/passkeys?id=k%2F1%2B'] = { ...LIST, passkeys: [LIST.passkeys[1]] }
    type(pw, 'correct horse battery')
    await click(host, 'Remove')
    expect(deletes().at(-1)?.body).toEqual({ current: 'correct horse battery' })
    expect(isOpen(0)).toBe(true)
  })

  it('a refusal stays on the sheet and says why; nothing is removed', async () => {
    const { host, changed } = await openRemove()
    net.answers['DELETE /api/account/passkeys?id=k%2F1%2B'] = fail(403, { code: 'passkey' })
    await click(host, 'Confirm with a passkey')
    expect(alertText(host)).toBe('Your passkey could not be confirmed.')
    net.answers['DELETE /api/account/passkeys?id=k%2F1%2B'] = fail(409, { code: 'last-way-in' })
    await click(host, 'Confirm with a passkey')
    expect(alertText(host)).toBe('It is your only way in, so it cannot be removed until there is another.')
    expect(isOpen(2)).toBe(true)
    expect(changed).not.toHaveBeenCalled()
    expect(net.toast).not.toHaveBeenCalled()
  })

  it('a dismissed prompt removes nothing and is no error; Cancel just closes', async () => {
    const { host } = await openRemove()
    net.passkeyAssertion.mockRejectedValueOnce(named('NotAllowedError'))
    await click(host, 'Confirm with a passkey')
    expect(deletes()).toEqual([])
    expect(alertText(host)).toBeNull()
    await click(host, 'Cancel')
    expect(isOpen(1)).toBe(true)
    expect(deletes()).toEqual([])
  })

  it('a prompt still open when the sheet goes is called off, and an answer after that removes nothing', async () => {
    const { host } = await openRemove()
    const prompt = openPrompt()
    await click(host, 'Confirm with a passkey')
    expect(prompt.signal?.aborted).toBe(false)
    unmountLast()
    expect(prompt.signal?.aborted).toBe(true)
    prompt.answer()
    await settle()
    expect(deletes()).toEqual([])
    expect(net.toast).not.toHaveBeenCalled()
  })
})

describe('Settings: adding a passkey', () => {
  async function openAdd(list: PasskeyList) {
    const host = await listSheet(list)
    await click(host, 'Add a passkey')
    return topSheet()
  }

  it('confirms with a passkey first, then opens the passkey prompt from its own tap and stores the new one', async () => {
    const host = await openAdd(LIST)
    expect(byPlaceholder(host, 'Current password')).toBeNull()
    type(byPlaceholder(host, 'Name, e.g. Work laptop'), 'YubiKey')
    net.answers['POST /api/account/passkeys/options'] = { cid: 'add-cid', options: { challenge: 'abc' } }
    await click(host, 'Confirm with a passkey')
    expect(net.calls.at(-1)).toEqual({
      path: '/api/account/passkeys/options',
      method: 'POST',
      body: { cid: 'login-cid', credential: { id: 'k1' } },
    })
    expect(net.createPasskey).not.toHaveBeenCalled() // nothing is created until the second tap
    net.answers['POST /api/account/passkeys/verify'] = LIST
    await click(host, 'Create passkey')
    expect(net.createPasskey).toHaveBeenCalledWith({ challenge: 'abc' })
    expect(net.calls.at(-1)).toEqual({
      path: '/api/account/passkeys/verify',
      method: 'POST',
      body: { cid: 'add-cid', credential: { id: 'new-key', response: {} }, name: 'YubiKey' },
    })
    expect(isOpen(0)).toBe(true)
    expect(net.toast).toHaveBeenCalledWith('Passkey added')
  })

  it('takes the current password as proof where there is one, and says when it is wrong', async () => {
    const host = await openAdd({ passkeys: [], password: true, lastWayIn: true })
    expect(button(host, 'Confirm with a passkey')).toBeUndefined()
    const pw = byPlaceholder(host, 'Current password')
    expect(pw?.getAttribute('autocomplete')).toBe('current-password')
    await submit(host)
    expect(alertText(host)).toBe('Enter your password.')
    net.answers['POST /api/account/passkeys/options'] = fail(403, { code: 'current-wrong' })
    type(pw, 'not it')
    await submit(host)
    expect(net.calls.at(-1)?.body).toEqual({ current: 'not it' })
    expect(alertText(host)).toBe('Your current password is not right.')
  })

  it('a dismissed prompt is no error; an authenticator that already holds one says so; a spent challenge starts over', async () => {
    const host = await openAdd(LIST)
    net.answers['POST /api/account/passkeys/options'] = { cid: 'add-cid', options: {} }
    await click(host, 'Confirm with a passkey')
    net.createPasskey.mockRejectedValueOnce(named('NotAllowedError'))
    await click(host, 'Create passkey')
    expect(alertText(host)).toBeNull()
    net.createPasskey.mockRejectedValueOnce(named('InvalidStateError'))
    await click(host, 'Create passkey')
    expect(alertText(host)).toBe('This device already has a passkey for this profile.')
    net.answers['POST /api/account/passkeys/verify'] = fail(400, { error: 'not verified' })
    await click(host, 'Create passkey')
    expect(alertText(host)).toBe('not verified')
    expect(button(host, 'Create passkey')).toBeUndefined()
    expect(button(host, 'Confirm with a passkey')).toBeTruthy()
  })
})

describe('Settings: a code for another device', () => {
  const linkSheet = async () => {
    const scope = accountScope()
    const host = mount(() => <DeviceLinkSheet scope={scope} close={() => {}} />)
    await settle()
    return host
  }
  it('says plainly when nothing here can confirm it is the owner', async () => {
    net.answers['GET /api/account/passkeys'] = { passkeys: [], password: false, lastWayIn: true }
    const host = await linkSheet()
    expect(button(host, 'Confirm with a passkey')).toBeUndefined()
    expect(byPlaceholder(host, 'Current password')).toBeNull()
    expect(host.textContent).toMatch(/has no passkey, and this server does not take passwords/)
    net.webauthn = false
    net.answers['GET /api/account/passkeys'] = LIST
    const other = await linkSheet()
    expect(other.textContent).toMatch(/This browser cannot confirm with your passkey/)
    expect(net.calls.filter((c) => c.method !== 'GET')).toEqual([])
  })

  it('after the proof shows the code and copies the link', async () => {
    net.answers['GET /api/account/passkeys'] = LIST
    net.answers['POST /api/account/device-link'] = { code: 'K7WQ-2MZP-4HXA', expires: Date.now() + 600000 }
    const host = await linkSheet()
    expect(host.textContent).not.toContain('K7WQ')
    await click(host, 'Confirm with a passkey')
    expect(net.calls.at(-1)).toEqual({
      path: '/api/account/device-link',
      method: 'POST',
      body: { cid: 'login-cid', credential: { id: 'k1' } },
    })
    const link = window.location.origin + window.location.pathname + '?link=K7WQ-2MZP-4HXA'
    expect(host.textContent).toContain('K7WQ-2MZP-4HXA')
    expect(host.textContent).toMatch(/works once, for 10 minutes/)
    await click(host, 'Copy link')
    expect(mocks.copyText).toHaveBeenCalledWith(link)
    expect(net.toast).toHaveBeenCalledWith('Copied')
  })

  it('says when the code has expired, lets go of it, and makes a new one from the start', async () => {
    net.answers['GET /api/account/passkeys'] = LIST
    net.answers['POST /api/account/device-link'] = { code: 'K7WQ-2MZP-4HXA', expires: Date.now() - 1 }
    const host = await linkSheet()
    await click(host, 'Confirm with a passkey')
    await settle()
    expect(host.textContent).toContain('This code has expired.')
    expect(host.textContent).not.toContain('K7WQ')
    await click(host, 'Make a new code')
    expect(host.textContent).not.toContain('K7WQ') // the old code is not held to come back
    expect(button(host, 'Confirm with a passkey')).toBeTruthy()
  })

  it('the code is never stored: not in the page, the store or the browser storage', async () => {
    net.answers['GET /api/account/passkeys'] = LIST
    net.answers['POST /api/account/device-link'] = { code: 'SECR-ET42-CODE', expires: Date.now() + 600000 }
    const host = await linkSheet()
    await click(host, 'Confirm with a passkey')
    expect(host.textContent).toContain('SECR-ET42-CODE')
    const kept = JSON.stringify({
      store: useStore.getState(),
      ls: Object.entries(localStorage),
      ss: Object.entries(sessionStorage),
    })
    expect(kept).not.toContain('SECR-ET42-CODE')
  })
})

describe('the other device: redeeming a code', () => {
  const OPTIONS = { cid: 'link-cid', options: { challenge: 'xyz' }, id: 'u1', name: 'Ana' }
  const CAUTION =
    'Only continue if this code comes from a device of your own. This browser is then signed in to “Ana”, and what you log here goes to that profile.'
  const redeem = async (user: { id: string; name: string } | null, linkCode: string | null) => {
    useStore.setState({ user, linkCode })
    const close = vi.fn()
    const host = mount(() => <DeviceLinkRedeemSheet close={close} />)
    await settle()
    return { host, close }
  }

  it('opens from its opener as a sheet of its own', async () => {
    openDeviceLinkRedeem()
    expect(topSheet().querySelector('h3')?.textContent).toBe('Add this device')
  })

  it('checks a code from the link at once, then creates the passkey and signs in like a passkey sign-in', async () => {
    net.answers['POST /api/device-link/options'] = OPTIONS
    net.answers['POST /api/device-link/verify'] = { user: { id: 'u1', name: 'Ana', admin: false } }
    const { host, close } = await redeem(null, 'K7WQ-2MZP-4HXA')
    expect(net.calls[0]).toEqual({ path: '/api/device-link/options', method: 'POST', body: { code: 'K7WQ-2MZP-4HXA' } })
    expect(host.textContent).toContain('for the profile “Ana”')
    expect(host.textContent).toContain(CAUTION)
    expect(host.textContent).not.toMatch(/signed in as/)
    expect(byPlaceholder(host, 'Code from your other device')?.value).toBe('K7WQ-2MZP-4HXA')
    await submit(host)
    expect(net.calls.filter((c) => c.path === '/api/device-link/options')).toHaveLength(1)
    expect(net.createPasskey).toHaveBeenCalledWith({ challenge: 'xyz' })
    expect(net.calls.at(-1)?.path).toBe('/api/device-link/verify')
    expect(net.calls.at(-1)?.body).toMatchObject({
      code: 'K7WQ-2MZP-4HXA',
      cid: 'link-cid',
      credential: { id: 'new-key' },
    })
    expect(setUser).toHaveBeenCalledWith({ id: 'u1', name: 'Ana', admin: false }, { adopt: { alwaysAsk: true } })
    expect(adoptProfile).toHaveBeenCalledWith(mocks.askAddDeviceData, { alwaysAsk: true })
    expect(useStore.getState().linkCode).toBeNull()
    expect(close).toHaveBeenCalled()
    expect(net.toast).toHaveBeenCalledWith('Signed in as Ana')
  })

  it('a typed code is checked on the tap; a wrong one stays on the sheet and says so', async () => {
    net.answers['POST /api/device-link/options'] = fail(400, { code: 'link-invalid' })
    const { host } = await redeem(null, null)
    expect(net.calls).toHaveLength(0)
    await submit(host)
    expect(alertText(host)).toBe('Enter the code from your other device.')
    type(byPlaceholder(host, 'Code from your other device'), 'wrng-code-0000')
    await submit(host)
    expect(net.calls[0]?.body).toEqual({ code: 'WRNG-CODE-0000' })
    expect(alertText(host)).toMatch(/wrong, already used or expired/)
    expect(net.createPasskey).not.toHaveBeenCalled()
    expect(setUser).not.toHaveBeenCalled()
  })

  it('after a refused verify it asks for fresh options next time, since the server spent the challenge', async () => {
    net.answers['POST /api/device-link/options'] = OPTIONS
    net.answers['POST /api/device-link/verify'] = fail(400, { error: 'not verified' })
    const { host } = await redeem(null, 'K7WQ-2MZP-4HXA')
    await submit(host)
    expect(alertText(host)).toBe('not verified')
    await submit(host)
    expect(net.calls.filter((c) => c.path === '/api/device-link/options')).toHaveLength(2)
  })

  it('the same account adding this browser keeps its copy as it is', async () => {
    net.answers['POST /api/device-link/options'] = OPTIONS
    net.answers['POST /api/device-link/verify'] = { user: { id: 'u1', name: 'Ana', admin: false } }
    const { host } = await redeem({ id: 'u1', name: 'Ana (old name)' }, 'K7WQ-2MZP-4HXA')
    expect(host.textContent).not.toMatch(/signed in as/)
    expect(host.textContent).not.toContain(CAUTION)
    await submit(host)
    expect(adoptProfile).not.toHaveBeenCalled()
    expect(net.toast).toHaveBeenCalledWith('Passkey added')
  })

  it('says so when another profile is signed in here', async () => {
    net.answers['POST /api/device-link/options'] = OPTIONS
    const { host } = await redeem({ id: 'u2', name: 'Bea' }, 'K7WQ-2MZP-4HXA')
    expect(host.textContent).toContain('This browser is signed in as “Bea”. Adding it to “Ana” signs “Bea” out here.')
    expect(host.textContent).toContain(CAUTION)
  })

  it('tells a different profile with the same name apart by its id', async () => {
    net.answers['POST /api/device-link/options'] = OPTIONS
    net.answers['POST /api/device-link/verify'] = { user: { id: 'u1', name: 'Ana', admin: false } }
    const { host } = await redeem({ id: 'u2', name: 'Ana' }, 'K7WQ-2MZP-4HXA')
    expect(host.textContent).toContain(
      'This code is for a different profile that is also called “Ana”, not the one this browser is signed in as. Adding it there signs yours out here.',
    )
    expect(host.textContent).toContain(CAUTION)
    await submit(host)
    expect(adoptProfile).toHaveBeenCalledWith(mocks.askAddDeviceData, { alwaysAsk: true })
    expect(net.toast).toHaveBeenCalledWith('Signed in as Ana')
    expect(net.toast).not.toHaveBeenCalledWith('Passkey added')
  })

  it('a browser without passkeys is told plainly, and nothing is asked of the server', async () => {
    net.webauthn = false
    const { host } = await redeem(null, 'K7WQ-2MZP-4HXA')
    expect(host.textContent).toMatch(/cannot create passkeys/)
    expect(net.calls).toHaveLength(0)
  })
})
