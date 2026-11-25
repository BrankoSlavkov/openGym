import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


/* Settings → Account with more than one passkey (#95): the Passkeys row and the code for another
   device in a signed-in browser, nothing of it for a guest or against a server that has no such
   list, and the password row asking again once the passkeys changed — whether a password may be
   removed depends on them. */
const mocks = vi.hoisted(() => {
  // `kept` is one array for good: KeptChangesRows re-asks whenever the function changes, and a
  // fresh [] per answer would re-render it forever.
  const state = { list: null as null | { passkeys?: { id: string; name: string | null; created: number | null; lastUsed: number | null; transports: string[] }[]; password?: boolean; lastWayIn?: boolean }, S: null as import('../lib/domain-types.ts').AppState | null, user: null as null | { id: string; name: string; }, sync: null as null | { status: string; pending: boolean; auth: boolean; lastError: null; lastSynced: number; server: null; }, config: null as null | { password_login: boolean; }, webauthn: true, sheets: [] as { render: import('../store/useUI.ts').SheetEntry['render']; opts?: import('../store/useUI.ts').SheetOptions }[], kept: [] ,
passkeyLogin: vi.fn(async () => ({ id: 'u1', name: 'andi' })),
api: vi.fn(async (path) =>
    path === '/api/account/password'
      ? { set: true, setAt: null, passkeys: 2, name: 'andi', nameTaken: false }
      : path === '/api/account/passkeys' || path === '/api/account/passkeys/rename'
        ? state.list
        : {},
  ),
snapshot: () => ({
    S: state.S,
    user: state.user,
    sync: state.sync,
    config: state.config,
    update: vi.fn(),
    replaceState: vi.fn(),
    setUser: vi.fn(),
    pullState: vi.fn(),
    pushState: vi.fn(),
    resetDemo: vi.fn(),
    syncNow: vi.fn(),
    unsyncedChanges: () => ({ owed: false, count: 0 }),
    keptChanges: async () => state.kept,
    signOut: vi.fn(),
    signOutAll: vi.fn(),
    adoptProfile: vi.fn(),
  }),
}

  state.list = {
    passkeys: [
      { id: 'k1', name: 'Laptop', created: null, lastUsed: null, transports: [] },
      { id: 'k2', name: null, created: null, lastUsed: null, transports: [] },
    ],
    password: true,
    lastWayIn: false,
  }


  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({
    toast: vi.fn(),
    openSheet: (render: import('../store/useUI.ts').SheetEntry['render'], opts?: import('../store/useUI.ts').SheetOptions) => {
      mocks.sheets.push({ render, opts })
      return {}
    },
  })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/api.ts', () => ({
  api: (...a: Parameters<NonNullable<typeof mocks.api>>) => mocks.api(...a),
  webauthnOK: () => mocks.webauthn,
  passkeyLogin: (...a: Parameters<NonNullable<typeof mocks.passkeyLogin>>) => mocks.passkeyLogin(...a),
  passkeyRegister: vi.fn(),
  IS_ANDROID: false,
  passkeyAssertion: vi.fn(),
  passwordLogin: vi.fn(),
  passwordRegister: vi.fn(),
  passwordResetRedeem: vi.fn(),
  createPasskey: vi.fn(),
}))
vi.mock('../lib/push.ts', () => ({
  pushSupported: () => false,
  enablePush: vi.fn(),
  disablePush: vi.fn(),
  sendTestPush: vi.fn(),
}))
vi.mock('../lib/wakelock.ts', () => ({ wakeLockSupported: () => false }))
vi.mock('../sheets.tsx', () => ({
  starterPlanSheet: vi.fn(),
  confirmSheet: vi.fn(),
  equipmentProfileSheet: vi.fn(),
  menuSheet: vi.fn(),
  askAddDeviceData: vi.fn(),
}))

globalThis.__APP_VERSION__ ??= 'test'

const mounted: Array<{ root: TestRoot; host: HTMLDivElement; }> = []
function mount(el: React.ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push({ root, host })
  interact(() => root.render(el))
  return host
}
const settle = () => interact(() => new Promise((r) => setTimeout(r, 0)))
const section = (page: HTMLDivElement, title: string) =>
  requiredTestValue([...page.querySelectorAll<HTMLElement>('.sect')].find((s) => s.querySelector<HTMLElement>('.sect-t')?.textContent === title))
const titles = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('.lrow-t')].map((t) => t.textContent)
const rowByTitle = (el: HTMLElement, title: string) =>
  [...el.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title)

beforeEach(() => {
  mocks.S = {
    unit: 'kg',
    restSec: 90,
    restPauseSec: 15,
    sound: false,
    effort: 'none',
    gifSize: 'full',
    workouts: [],
    routines: [],
    exWeights: {},
  }
  mocks.user = { id: 'u1', name: 'andi' }
  mocks.sync = {
    status: 'ok',
    pending: false,
    auth: false,
    lastError: null,
    lastSynced: Date.now(),
    server: null,
  }
  mocks.config = { password_login: true }
  mocks.webauthn = true
  mocks.sheets.length = 0
  mocks.passkeyLogin.mockClear()
  mocks.api.mockClear()
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach(({ root, host }) => {
      root.unmount()
      host.remove()
    })
  })
})

const asked = (path: string) => mocks.api.mock.calls.filter(([p]) => p === path).length

describe('Settings: passkeys and another device', () => {
  it('a signed-in browser lists its passkeys and offers a code for another device, in Account', async () => {
    const page = mount(<Settings page="account" />)
    await settle()
    const account = section(page, 'Account')
    expect(titles(account)).toEqual(expect.arrayContaining(['Passkeys', 'Add another device']))
    expect(requiredTestValue(rowByTitle(account, 'Passkeys')).textContent).toContain('2 passkeys')
    // Above the password, which is about another way in.
    const order = titles(account)
    expect(order.indexOf('Add another device')).toBeLessThan(order.indexOf('Password'))
  })

  it('a guest gets neither, and nothing is asked', async () => {
    mocks.user = null
    const page = mount(<Settings page="account" />)
    await settle()
    expect(titles(page)).not.toContain('Passkeys')
    expect(titles(page)).not.toContain('Add another device')
    expect(asked('/api/account/passkeys')).toBe(0)
  })

  it('a server without the list shows neither row', async () => {
    const list = mocks.list
    mocks.list = {}
    try {
      const page = mount(<Settings page="account" />)
      await settle()
      expect(titles(page)).not.toContain('Passkeys')
      expect(titles(page)).not.toContain('Add another device')
      expect(titles(section(page, 'Account'))).toContain('Password')
    } finally {
      mocks.list = list
    }
  })

  // Settings opened while the server was down: both reads failed, and the rows stayed missing
  // until Settings was opened again, even with the block above saying "All synced".
  it('rows that found the server down come back once the store hears from it, and rows that loaded are not asked again', async () => {
    const answer = mocks.api.getMockImplementation()
    mocks.api.mockImplementation(async (path: string) => {
      if (path === '/api/account/passkeys' || path === '/api/account/password')
        throw Object.assign(new Error('HTTP 502'), { status: 502, data: {} })
      return requiredTestValue(answer)(path)
    })
    const page = mount(<Settings page="account" />)
    await settle()
    expect(titles(section(page, 'Account'))).not.toEqual(expect.arrayContaining(['Passkeys']))
    expect(titles(section(page, 'Account'))).not.toContain('Password')

    mocks.api.mockImplementation(requiredTestValue(answer))
    mocks.sync = { ...requiredTestValue(mocks.sync), lastSynced: requiredTestValue(mocks.sync).lastSynced + 30000 } // a check that found both sides in step
    void interact(() => requiredTestValue(mounted.at(-1)).root.render(<Settings page="account" />))
    await settle()
    expect(titles(section(page, 'Account'))).toEqual(
      expect.arrayContaining(['Passkeys', 'Add another device', 'Password']),
    )
    expect(asked('/api/account/passkeys')).toBe(2)
    expect(asked('/api/account/password')).toBe(2)

    mocks.sync = { ...requiredTestValue(mocks.sync), lastSynced: requiredTestValue(mocks.sync).lastSynced + 30000 }
    void interact(() => requiredTestValue(mounted.at(-1)).root.render(<Settings page="account" />))
    await settle()
    expect(asked('/api/account/passkeys')).toBe(2)
    expect(asked('/api/account/password')).toBe(2)
  })

  it('a refusal is an answer: a row the server turned down is not asked for on every sync', async () => {
    const answer = mocks.api.getMockImplementation()
    mocks.api.mockImplementation(async (path: string) => {
      if (path === '/api/account/passkeys') throw Object.assign(new Error('HTTP 404'), { status: 404, data: {} })
      return requiredTestValue(answer)(path)
    })
    try {
      const page = mount(<Settings page="account" />)
      await settle()
      mocks.sync = { ...requiredTestValue(mocks.sync), lastSynced: requiredTestValue(mocks.sync).lastSynced + 30000 }
      void interact(() => requiredTestValue(mounted.at(-1)).root.render(<Settings page="account" />))
      await settle()
      expect(titles(page)).not.toContain('Passkeys')
      expect(asked('/api/account/passkeys')).toBe(1)
    } finally {
      mocks.api.mockImplementation(requiredTestValue(answer))
    }
  })

  it('a change to the passkeys reads the list and the password row again', async () => {
    const page = mount(<Settings page="account" />)
    await settle()
    expect(asked('/api/account/passkeys')).toBe(1)
    expect(asked('/api/account/password')).toBe(1)
    void interact(() => requiredTestValue(rowByTitle(section(page, 'Account'), 'Passkeys')).click())
    const list = mount(requiredTestValue(mocks.sheets.at(-1)).render(() => {}))
    await settle()
    void interact(() => requiredTestValue(rowByTitle(list, 'Laptop')).click())
    const edit = mount(requiredTestValue(mocks.sheets.at(-1)).render(() => {}))
    await interactAsync(async () => {
      requiredTestValue(edit.querySelector('form')).dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    await settle()
    expect(asked('/api/account/passkeys/rename')).toBe(1)
    expect(asked('/api/account/passkeys')).toBe(3) // Settings, the sheet, and Settings again
    expect(asked('/api/account/password')).toBe(2)
  })
})
