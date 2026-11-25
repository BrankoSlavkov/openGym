import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import {
  passkeyError,
  PasskeysRow,
  PasskeysSheet,
  DeviceLinkSheet,
  DeviceLinkRedeemSheet,
} from './Passkeys.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


/* More passkeys and one-time codes for another device, on screen (#95): the Settings list and
   what editing, removing and adding send — removing and adding both behind the proof step; the
   code sheet with its proof and expiry; and the other device's redeem sheet. The API and the passkey prompts are stand-ins; what each step
   sends, and what it says back in the UI language, is the point. */
interface JsonOptions { method?: string; body?: string; signal?: AbortSignal }
interface ApiCall { path: string; method: string; body: Record<string, unknown> | null }
interface Proof { cid: string; credential: { id: string } }
const mocks = vi.hoisted(() => {
  const state = { webauthn: true, sheets: [] as { render: (close: () => void) => React.ReactNode; opts?: import('../store/useUI.ts').SheetOptions }[], answers: {} as Record<string, unknown>, calls: [] as ApiCall[], store: {} as Partial<import('../store/useStore.ts').StoreState> ,
toast: vi.fn(),
setUser: vi.fn<(user: unknown) => void>(),
adoptProfile: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({})),
passkeyAssertion: vi.fn<({ signal }?: { signal?: AbortSignal }) => Promise<Proof>>(async () => ({ cid: 'login-cid', credential: { id: 'k1' } })),
createPasskey: vi.fn<(options: unknown) => Promise<{ id: string; response: Record<string, unknown> }>>(async () => ({ id: 'new-key', response: {} })),
copyText: vi.fn<(text: string) => Promise<boolean>>(async () => true),
askAddDeviceData: vi.fn<typeof import('../sheets.tsx').askAddDeviceData>(),
api: vi.fn(async (path: string, init?: JsonOptions) => {
    const method = init?.method || 'GET'
    state.calls.push({ path, method, body: init?.body ? JSON.parse(init.body) : null })
    const a = state.answers[method + ' ' + path.split('?')[0]]
    if (a instanceof Error) throw a
    return typeof a === 'function' ? a() : (a ?? {})
  }),
snapshot: () => ({ ...state.store, setUser: state.setUser, adoptProfile: state.adoptProfile }),
}









  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  useStore.setState = (patch: Partial<import('../store/useStore.ts').StoreState>) => Object.assign(mocks.store, patch)
  return { useStore }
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
  createPasskey: (...a: Parameters<NonNullable<typeof mocks.createPasskey>>) => mocks.createPasskey(...a),
  // PasswordAuth.tsx, for passwordError, imports these too.
  passwordLogin: vi.fn(),
  passwordRegister: vi.fn(),
  passwordResetRedeem: vi.fn(),
}))
vi.mock('../lib/clipboard.ts', () => ({ copyText: (...a: Parameters<NonNullable<typeof mocks.copyText>>) => mocks.copyText(...a) }))
vi.mock('../sheets.tsx', () => ({ askAddDeviceData: mocks.askAddDeviceData }))

const fail = (status: string|number, data: { error?: string; code?: string }) => Object.assign(new Error(data?.error || 'HTTP ' + status), { status, data })
const named = (name: string|undefined, e = new Error(name)) => Object.assign(e, { name })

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
function type(el: HTMLElement|null, value: string) {
  interact(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set).call(el, value)
    ;requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const byPlaceholder = (host: HTMLDivElement, p: string) => host.querySelector<HTMLInputElement>(`input[placeholder="${p}"]`)
const button = (host: HTMLDivElement, text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text)
const click = async (host: HTMLDivElement, text: string) => {
  void interact(() => requiredTestValue(button(host, text)).click())
  await settle()
}
const submit = async (host: ParentNode) => {
  interact(() => {
    $<HTMLFormElement>(host, 'form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  await settle()
}
const alertText = (host: HTMLDivElement) => host.querySelector<HTMLElement>('[role="alert"]')?.textContent || null
// The sheet a tap opened, mounted on its own.
const openedSheet = (i = mocks.sheets.length - 1) => {
  const close = vi.fn()
  return { host: mount(mocks.sheets[i].render(close)), close }
}
// The last sheet mounted goes away, as when it is closed.
const unmountLast = () =>
  interact(() => {
    const m = mounted.pop()
    requiredTestValue(m).root.unmount()
    requiredTestValue(m).host.remove()
  })
// A passkey prompt that stays open until the test answers it, and says whether it was called off.
function openPrompt() {
  const p = { signal: undefined as AbortSignal | undefined, answer: (): void => { throw new Error('Prompt not open') }, fail: (_error: unknown): void => { throw new Error('Prompt not open') } }
  mocks.passkeyAssertion.mockImplementationOnce(
    ({ signal } = {}) =>
      new Promise<Proof>((resolve, reject) => {
        p.signal = signal
        p.answer = () => resolve({ cid: 'login-cid', credential: { id: 'k1' } })
        p.fail = (e: unknown) => reject(e)
      }),
  )
  return p
}

const LIST = {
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

beforeEach(() => {
  mocks.webauthn = true
  mocks.sheets.length = 0
  mocks.answers = {}
  mocks.calls.length = 0
  mocks.store = { user: { id: 'u1', name: 'Ana' }, linkCode: null }
  for (const f of [
    mocks.toast,
    mocks.setUser,
    mocks.adoptProfile,
    mocks.passkeyAssertion,
    mocks.createPasskey,
    mocks.copyText,
    mocks.askAddDeviceData,
  ])
    f.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  interact(() => {
    mounted.splice(0).forEach(({ root, host }) => {
      root.unmount()
      host.remove()
    })
  })
})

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
    expect(mount(<PasskeysRow state={LIST} changed={() => {}} />).textContent).toContain('2 passkeys')
    expect(
      mount(<PasskeysRow state={{ ...LIST, passkeys: [LIST.passkeys[0]] }} changed={() => {}} />).textContent,
    ).toContain('1 passkey')
    expect(mount(<PasskeysRow state={{ ...LIST, passkeys: [] }} changed={() => {}} />).textContent).toMatch(/None yet/)
    expect(mount(<PasskeysRow state={null} />).textContent).toBe('')
  })

  it('lists each one by name or number, with when it was added and last used — the year only when it is not this one', async () => {
    mocks.answers['GET /api/account/passkeys'] = LIST
    const host = mount(<PasskeysSheet close={() => {}} changed={() => {}} />)
    await settle()
    const rows = [...host.querySelectorAll<HTMLElement>('.lrow')].map((r) => r.textContent)
    expect(rows[0]).toMatch(/^Laptop/)
    expect(rows[0]).toMatch(/Added 1 Sept? 2025 · Last used \d+ \S+$/)
    expect(rows[0]).not.toContain(String(new Date().getFullYear()))
    expect(rows[1]).toBe('Passkey 2')
    expect(host.textContent).not.toMatch(/only way in/)
  })

  it('says why the only passkey stays, and its sheet offers no Remove', async () => {
    mocks.answers['GET /api/account/passkeys'] = { passkeys: [LIST.passkeys[0]], password: false, lastWayIn: true }
    const host = mount(<PasskeysSheet close={() => {}} changed={() => {}} />)
    await settle()
    expect(host.textContent).toMatch(/only way in/)
    void interact(() => $(host, '.lrow').click())
    const { host: edit } = openedSheet()
    expect(button(edit, 'Remove passkey')).toBeUndefined()
    expect(edit.textContent).toMatch(/only way in/)
  })

  it('renames one', async () => {
    mocks.answers['GET /api/account/passkeys'] = LIST
    const changed = vi.fn()
    const host = mount(<PasskeysSheet close={() => {}} changed={changed} />)
    await settle()
    void interact(() => $(host, '.lrow').click())
    const { host: edit, close } = openedSheet()
    expect($(edit, 'h3').textContent).toBe('Laptop')
    mocks.answers['POST /api/account/passkeys/rename'] = {
      ...LIST,
      passkeys: [{ ...LIST.passkeys[0], name: 'Work laptop' }, LIST.passkeys[1]],
    }
    type(byPlaceholder(edit, 'Name, e.g. Work laptop'), 'Work laptop')
    await submit(edit)
    expect(mocks.calls.at(-1)).toEqual({
      path: '/api/account/passkeys/rename',
      method: 'POST',
      body: { id: 'k/1+', name: 'Work laptop' },
    })
    expect(close).toHaveBeenCalled()
    expect(changed).toHaveBeenCalledTimes(1)
  })
})

/* Removing asks for the proof adding does (proveOwner in api/server.js), on the sheet that says
   what removing means: the tap that confirms it is the proof, and the proof goes with the removal
   and nothing else. */
describe('Settings: removing a passkey', () => {
  async function openRemove(list = LIST) {
    mocks.answers['GET /api/account/passkeys'] = list
    const changed = vi.fn()
    const host = mount(<PasskeysSheet close={() => {}} changed={changed} />)
    await settle()
    void interact(() => $(host, '.lrow').click())
    const edit = openedSheet()
    void interact(() => requiredTestValue(button(edit.host, 'Remove passkey')).click())
    return { ...openedSheet(), edit, changed }
  }
  const deletes = () => mocks.calls.filter((c) => c.method === 'DELETE')

  it('says sessions stay, sends nothing until the passkey confirms, then removes with that proof', async () => {
    const { host, close, edit, changed } = await openRemove()
    expect($(host, 'h3').textContent).toBe('Remove this passkey?')
    expect(host.textContent).toContain('Laptop')
    expect(host.textContent).toMatch(/stays signed in. If it was lost, use Sign out everywhere/)
    expect(host.textContent).toContain('First confirm that it is you.')
    // No password on this profile, or none that counts: the passkey is the only proof offered.
    expect(byPlaceholder(host, 'Current password')).toBeNull()
    expect(deletes()).toEqual([])
    expect(requiredTestValue(button(host, 'Confirm with a passkey')).className).toMatch(/\bdanger\b/)

    mocks.answers['DELETE /api/account/passkeys'] = { ...LIST, passkeys: [LIST.passkeys[1]], lastWayIn: true }
    await click(host, 'Confirm with a passkey')
    expect(mocks.passkeyAssertion).toHaveBeenCalledTimes(1)
    expect(deletes()).toEqual([
      {
        path: '/api/account/passkeys?id=k%2F1%2B',
        method: 'DELETE',
        body: { cid: 'login-cid', credential: { id: 'k1' } },
      },
    ])
    expect(close).toHaveBeenCalled()
    expect(edit.close).toHaveBeenCalled()
    expect(changed).toHaveBeenCalledTimes(1)
    expect(mocks.toast).toHaveBeenCalledWith('Passkey removed')
  })

  it('takes the password where it counts, and says when it is missing or wrong', async () => {
    const { host, close } = await openRemove({ ...LIST, password: true })
    const pw = byPlaceholder(host, 'Current password')
    expect(requiredTestValue(pw).getAttribute('autocomplete')).toBe('current-password')
    // Either way it removes, so both say so in red.
    expect(requiredTestValue(button(host, 'Confirm with a passkey')).className).toMatch(/\bdanger\b/)
    expect(requiredTestValue(button(host, 'Remove')).className).toMatch(/\bdanger\b/)
    await submit(host)
    expect(alertText(host)).toBe('Enter your password.')
    expect(deletes()).toEqual([])
    mocks.answers['DELETE /api/account/passkeys'] = fail(403, { code: 'current-wrong' })
    type(pw, 'not it')
    await submit(host)
    expect(requiredTestValue(deletes().at(-1)).body).toEqual({ current: 'not it' })
    expect(alertText(host)).toBe('Your current password is not right.')
    expect(close).not.toHaveBeenCalled()
    mocks.answers['DELETE /api/account/passkeys'] = { ...LIST, passkeys: [LIST.passkeys[1]] }
    type(pw, 'correct horse battery')
    await click(host, 'Remove')
    expect(requiredTestValue(deletes().at(-1)).body).toEqual({ current: 'correct horse battery' })
    expect(close).toHaveBeenCalled()
  })

  it('a refusal stays on the sheet and says why; nothing is removed', async () => {
    const { host, close, changed } = await openRemove()
    mocks.answers['DELETE /api/account/passkeys'] = fail(403, { code: 'passkey' })
    await click(host, 'Confirm with a passkey')
    expect(alertText(host)).toBe('Your passkey could not be confirmed.')
    // Another device took the other passkey away meanwhile: this one is the last way in now.
    mocks.answers['DELETE /api/account/passkeys'] = fail(409, { code: 'last-way-in' })
    await click(host, 'Confirm with a passkey')
    expect(alertText(host)).toBe('It is your only way in, so it cannot be removed until there is another.')
    expect(close).not.toHaveBeenCalled()
    expect(changed).not.toHaveBeenCalled()
    expect(mocks.toast).not.toHaveBeenCalled()
  })

  it('a dismissed prompt removes nothing and is no error; Cancel just closes', async () => {
    const { host, close } = await openRemove()
    mocks.passkeyAssertion.mockRejectedValueOnce(named('NotAllowedError'))
    await click(host, 'Confirm with a passkey')
    expect(deletes()).toEqual([])
    expect(alertText(host)).toBeNull()
    await click(host, 'Cancel')
    expect(close).toHaveBeenCalled()
    expect(deletes()).toEqual([])
  })

  it('a prompt still open when the sheet goes is called off, and an answer after that removes nothing', async () => {
    const { host } = await openRemove()
    const prompt = openPrompt()
    await click(host, 'Confirm with a passkey')
    expect(requiredTestValue(prompt.signal).aborted).toBe(false)
    unmountLast()
    expect(requiredTestValue(prompt.signal).aborted).toBe(true)
    // A browser that answers anyway: the answer is for a sheet that is gone.
    await interactAsync(async () => {
      prompt.answer()
    })
    await settle()
    expect(deletes()).toEqual([])
    expect(mocks.toast).not.toHaveBeenCalled()
  })
})

describe('Settings: adding a passkey', () => {
  async function openAdd(list: { passkeys: never[]|({ id: string; name: string; created: string; lastUsed: string; transports: string[] }|{ id: string; name: null; created: null; lastUsed: null; transports: never[] })[]; password: boolean; lastWayIn: boolean }) {
    mocks.answers['GET /api/account/passkeys'] = list
    const host = mount(<PasskeysSheet close={() => {}} changed={() => {}} />)
    await settle()
    await click(host, 'Add a passkey')
    return openedSheet()
  }

  it('confirms with a passkey first, then opens the passkey prompt from its own tap and stores the new one', async () => {
    const { host, close } = await openAdd(LIST)
    // No password on this profile: only the passkey proof is offered.
    expect(byPlaceholder(host, 'Current password')).toBeNull()
    type(byPlaceholder(host, 'Name, e.g. Work laptop'), 'YubiKey')
    mocks.answers['POST /api/account/passkeys/options'] = { cid: 'add-cid', options: { challenge: 'abc' } }
    await click(host, 'Confirm with a passkey')
    expect(mocks.calls.at(-1)).toEqual({
      path: '/api/account/passkeys/options',
      method: 'POST',
      body: { cid: 'login-cid', credential: { id: 'k1' } },
    })
    // Nothing is created until the second tap.
    expect(mocks.createPasskey).not.toHaveBeenCalled()
    mocks.answers['POST /api/account/passkeys/verify'] = LIST
    await click(host, 'Create passkey')
    expect(mocks.createPasskey).toHaveBeenCalledWith({ challenge: 'abc' })
    expect(mocks.calls.at(-1)).toEqual({
      path: '/api/account/passkeys/verify',
      method: 'POST',
      body: { cid: 'add-cid', credential: { id: 'new-key', response: {} }, name: 'YubiKey' },
    })
    expect(close).toHaveBeenCalled()
    expect(mocks.toast).toHaveBeenCalledWith('Passkey added')
  })

  it('takes the current password as proof where there is one, and says when it is wrong', async () => {
    const { host } = await openAdd({ passkeys: [], password: true, lastWayIn: true })
    expect(button(host, 'Confirm with a passkey')).toBeUndefined()
    const pw = byPlaceholder(host, 'Current password')
    expect(requiredTestValue(pw).getAttribute('autocomplete')).toBe('current-password')
    await submit(host)
    expect(alertText(host)).toBe('Enter your password.')
    mocks.answers['POST /api/account/passkeys/options'] = fail(403, { code: 'current-wrong' })
    type(pw, 'not it')
    await submit(host)
    expect(requiredTestValue(mocks.calls.at(-1)).body).toEqual({ current: 'not it' })
    expect(alertText(host)).toBe('Your current password is not right.')
  })

  it('a dismissed prompt is no error; an authenticator that already holds one says so', async () => {
    const { host } = await openAdd(LIST)
    mocks.answers['POST /api/account/passkeys/options'] = { cid: 'add-cid', options: {} }
    await click(host, 'Confirm with a passkey')
    mocks.createPasskey.mockRejectedValueOnce(named('NotAllowedError'))
    await click(host, 'Create passkey')
    expect(alertText(host)).toBeNull()
    mocks.createPasskey.mockRejectedValueOnce(named('InvalidStateError'))
    await click(host, 'Create passkey')
    expect(alertText(host)).toBe('This device already has a passkey for this profile.')
  })
})

describe('Settings: a code for another device', () => {
  it('says plainly when nothing here can confirm it is the owner', async () => {
    // A profile that only has a password, on an instance that switched passwords off.
    mocks.answers['GET /api/account/passkeys'] = { passkeys: [], password: false, lastWayIn: true }
    const host = mount(<DeviceLinkSheet close={() => {}} />)
    await settle()
    expect(button(host, 'Confirm with a passkey')).toBeUndefined()
    expect(byPlaceholder(host, 'Current password')).toBeNull()
    expect(host.textContent).toMatch(/has no passkey, and this server does not take passwords/)
    // A passkey this browser cannot use is another matter: another device can.
    mocks.webauthn = false
    mocks.answers['GET /api/account/passkeys'] = LIST
    const other = mount(<DeviceLinkSheet close={() => {}} />)
    await settle()
    expect(other.textContent).toMatch(/This browser cannot confirm with your passkey/)
    expect(mocks.calls.filter((c) => c.method !== 'GET')).toEqual([])
  })

  it('after the proof shows the code and copies the link', async () => {
    mocks.answers['GET /api/account/passkeys'] = LIST
    mocks.answers['POST /api/account/device-link'] = { code: 'K7WQ-2MZP-4HXA', expires: Date.now() + 600000 }
    const host = mount(<DeviceLinkSheet close={() => {}} />)
    await settle()
    await click(host, 'Confirm with a passkey')
    expect(mocks.calls.at(-1)).toEqual({
      path: '/api/account/device-link',
      method: 'POST',
      body: { cid: 'login-cid', credential: { id: 'k1' } },
    })
    const link = window.location.origin + window.location.pathname + '?link=K7WQ-2MZP-4HXA'
    expect(host.textContent).toContain('K7WQ-2MZP-4HXA')
    expect(host.textContent).toMatch(/works once, for 10 minutes/)
    await click(host, 'Copy link')
    expect(mocks.copyText).toHaveBeenCalledWith(link)
    expect(mocks.toast).toHaveBeenCalledWith('Copied')
  })

  it('says when the code has expired, and makes a new one from the start', async () => {
    mocks.answers['GET /api/account/passkeys'] = LIST
    mocks.answers['POST /api/account/device-link'] = { code: 'K7WQ-2MZP-4HXA', expires: Date.now() - 1 }
    const host = mount(<DeviceLinkSheet close={() => {}} />)
    await settle()
    await click(host, 'Confirm with a passkey')
    await settle()
    expect(host.textContent).toContain('This code has expired.')
    await click(host, 'Make a new code')
    expect(button(host, 'Confirm with a passkey')).toBeTruthy()
  })
})

describe('the other device: redeeming a code', () => {
  const OPTIONS = { cid: 'link-cid', options: { challenge: 'xyz' }, id: 'u1', name: 'Ana' }
  const CAUTION =
    'Only continue if this code comes from a device of your own. This browser is then signed in to “Ana”, and what you log here goes to that profile.'

  it('checks a code from the link at once, then creates the passkey and signs in like a passkey sign-in', async () => {
    mocks.store = { user: null, linkCode: 'K7WQ-2MZP-4HXA' }
    mocks.answers['POST /api/device-link/options'] = OPTIONS
    mocks.answers['POST /api/device-link/verify'] = { user: { id: 'u1', name: 'Ana', admin: false } }
    const close = vi.fn()
    const host = mount(<DeviceLinkRedeemSheet close={close} />)
    await settle()
    expect(mocks.calls[0]).toEqual({
      path: '/api/device-link/options',
      method: 'POST',
      body: { code: 'K7WQ-2MZP-4HXA' },
    })
    expect(host.textContent).toContain('for the profile “Ana”')
    // A guest is told where this device ends up, and that the code has to be their own.
    expect(host.textContent).toContain(CAUTION)
    expect(host.textContent).not.toMatch(/signed in as/)
    expect(requiredTestValue(byPlaceholder(host, 'Code from your other device')).value).toBe('K7WQ-2MZP-4HXA')
    await submit(host)
    // The options already here are used as they are: the prompt opens straight from the tap.
    expect(mocks.calls.filter((c) => c.path === '/api/device-link/options')).toHaveLength(1)
    expect(mocks.createPasskey).toHaveBeenCalledWith({ challenge: 'xyz' })
    expect(requiredTestValue(mocks.calls.at(-1)).path).toBe('/api/device-link/verify')
    expect(requiredTestValue(mocks.calls.at(-1)).body).toMatchObject({
      code: 'K7WQ-2MZP-4HXA',
      cid: 'link-cid',
      credential: { id: 'new-key' },
    })
    expect(mocks.setUser).toHaveBeenCalledWith({ id: 'u1', name: 'Ana', admin: false }, { adopt: { alwaysAsk: true } })
    // What this device logged goes into that profile only when asked, even into an empty one.
    expect(mocks.adoptProfile).toHaveBeenCalledWith(mocks.askAddDeviceData, { alwaysAsk: true })
    expect(mocks.store.linkCode).toBeNull()
    expect(close).toHaveBeenCalled()
    expect(mocks.toast).toHaveBeenCalledWith('Signed in as Ana')
  })

  it('a typed code is checked on the tap; a wrong one stays on the sheet and says so', async () => {
    mocks.store = { user: null, linkCode: null }
    mocks.answers['POST /api/device-link/options'] = fail(400, { code: 'link-invalid' })
    const host = mount(<DeviceLinkRedeemSheet close={() => {}} />)
    await settle()
    expect(mocks.calls).toHaveLength(0)
    await submit(host)
    expect(alertText(host)).toBe('Enter the code from your other device.')
    type(byPlaceholder(host, 'Code from your other device'), 'wrng-code-0000')
    await submit(host)
    expect(mocks.calls[0].body).toEqual({ code: 'WRNG-CODE-0000' })
    expect(alertText(host)).toMatch(/wrong, already used or expired/)
    expect(mocks.createPasskey).not.toHaveBeenCalled()
    expect(mocks.setUser).not.toHaveBeenCalled()
  })

  it('after a refused verify it asks for fresh options next time, since the server spent the challenge', async () => {
    mocks.store = { user: null, linkCode: 'K7WQ-2MZP-4HXA' }
    mocks.answers['POST /api/device-link/options'] = OPTIONS
    mocks.answers['POST /api/device-link/verify'] = fail(400, { error: 'not verified' })
    const host = mount(<DeviceLinkRedeemSheet close={() => {}} />)
    await settle()
    await submit(host)
    expect(alertText(host)).toBe('not verified')
    await submit(host)
    expect(mocks.calls.filter((c) => c.path === '/api/device-link/options')).toHaveLength(2)
  })

  it('the same account adding this browser keeps its copy as it is', async () => {
    // Renamed since this browser signed in: the id is what makes it the same profile.
    mocks.store = { user: { id: 'u1', name: 'Ana (old name)' }, linkCode: 'K7WQ-2MZP-4HXA' }
    mocks.answers['POST /api/device-link/options'] = OPTIONS
    mocks.answers['POST /api/device-link/verify'] = { user: { id: 'u1', name: 'Ana', admin: false } }
    const host = mount(<DeviceLinkRedeemSheet close={() => {}} />)
    await settle()
    expect(host.textContent).not.toMatch(/signed in as/)
    expect(host.textContent).not.toContain(CAUTION)
    await submit(host)
    expect(mocks.adoptProfile).not.toHaveBeenCalled()
    expect(mocks.toast).toHaveBeenCalledWith('Passkey added')
  })

  it('says so when another profile is signed in here', async () => {
    mocks.store = { user: { id: 'u2', name: 'Bea' }, linkCode: 'K7WQ-2MZP-4HXA' }
    mocks.answers['POST /api/device-link/options'] = OPTIONS
    const host = mount(<DeviceLinkRedeemSheet close={() => {}} />)
    await settle()
    expect(host.textContent).toContain('This browser is signed in as “Bea”. Adding it to “Ana” signs “Bea” out here.')
    expect(host.textContent).toContain(CAUTION)
  })

  it('tells a different profile with the same name apart by its id', async () => {
    // Someone else's profile, named like the one signed in here on purpose.
    mocks.store = { user: { id: 'u2', name: 'Ana' }, linkCode: 'K7WQ-2MZP-4HXA' }
    mocks.answers['POST /api/device-link/options'] = OPTIONS
    mocks.answers['POST /api/device-link/verify'] = { user: { id: 'u1', name: 'Ana', admin: false } }
    const host = mount(<DeviceLinkRedeemSheet close={() => {}} />)
    await settle()
    expect(host.textContent).toContain(
      'This code is for a different profile that is also called “Ana”, not the one this browser is signed in as. Adding it there signs yours out here.',
    )
    expect(host.textContent).toContain(CAUTION)
    await submit(host)
    // Went on anyway: signed in to that profile, never greeted as if it were the one before.
    expect(mocks.adoptProfile).toHaveBeenCalledWith(mocks.askAddDeviceData, { alwaysAsk: true })
    expect(mocks.toast).toHaveBeenCalledWith('Signed in as Ana')
    expect(mocks.toast).not.toHaveBeenCalledWith('Passkey added')
  })

  it('a browser without passkeys is told plainly, and nothing is asked of the server', async () => {
    mocks.webauthn = false
    mocks.store = { user: null, linkCode: 'K7WQ-2MZP-4HXA' }
    const host = mount(<DeviceLinkRedeemSheet close={() => {}} />)
    await settle()
    expect(host.textContent).toMatch(/cannot create passkeys/)
    expect(mocks.calls).toHaveLength(0)
  })
})
