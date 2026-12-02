/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Account in Solid (migration-plan.md, D1; were Settings.account-id, .passkeys, .password and
// .server-sync tests): the server block, the account's rows for a signed-in browser and for a guest,
// signing out here or everywhere, and the account's id. The real store and sheets; the network and
// the passkey prompts are stand-ins with made-up credentials.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi, type Mock } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { setNav } from '../../lib/nav.ts'
import { interact } from '../../test-mount.ts'
import {
  LOCAL_SYNC,
  button,
  click,
  fail,
  mount,
  net,
  resetAccount,
  rowTitled,
  settle,
  submit,
  tapRow,
  titles,
  topSheet,
  unmountAll,
} from '../../components/account/account.test-util.tsx'
import { loadPasswordSheets } from '../../components/password/password-sheets-lazy.ts'
import { loadDeviceLinkRedeem } from '../../components/passkeys/device-link-redeem.ts'
import AccountPage from './AccountPage.solid.tsx'

vi.mock('../../lib/api.ts', async (orig) =>
  (await import('../../components/account/account-net.test-util.ts')).apiMock(await orig()),
)

const BASE = 'https://gym.example.com'
const ID = 'k3v9q0x2mz7a'
const LIST = {
  passkeys: [
    { id: 'k1', name: 'Laptop', created: null, lastUsed: null, transports: [] },
    { id: 'k2', name: null, created: null, lastUsed: null, transports: [] },
  ],
  password: false,
  lastWayIn: false,
}
const sync = (status: string, extra = {}) => ({
  status,
  offline: false,
  pending: false,
  auth: false,
  lastError: null,
  lastSynced: 0,
  server: BASE,
  ...extra,
})
const navs: string[] = []
const store = {
  signOut: vi.fn(async (_o?: object) => ({ owed: false, count: 0 }) as object),
  signOutAll: vi.fn(async (_o?: object) => ({ owed: false, count: 0 }) as object),
  unsynced: { owed: false, count: 0 } as { owed: boolean; count: number | null },
  kept: [] as { server: string; uid: string; name: string; at: number }[],
  setUser: vi.fn(),
  adoptProfile: vi.fn(async () => ({})),
}

const page = async () => {
  const host = mount(() => <AccountPage />)
  await settle()
  return host
}
const section = (host: ParentNode, title: string) =>
  [...host.querySelectorAll<HTMLElement>('.sect')].find((s) => s.querySelector('.sect-t')?.textContent === title)
const asked = (path: string) => net.calls.filter((c) => c.path === path && c.method === 'GET').length
const bump = () => {
  const s = useStore.getState().sync
  if (s) useStore.setState({ sync: { ...s, lastSynced: (s.lastSynced || 0) + 30000 } })
}

// Loaded on first use in the app; here ahead, so a sheet opens within the test's settle (the
// owed-changes sheet is a dynamic import in leaveServer, slow under a full run's load).
beforeAll(async () => {
  await loadPasswordSheets()
  await loadDeviceLinkRedeem()
  await import('../../components/OwedSheet.solid.tsx')
})
beforeEach(() => {
  resetAccount({ id: ID, name: 'andi' }, { password_login: true })
  navs.length = 0
  setNav((to) => void navs.push(String(to)))
  store.signOut.mockReset().mockResolvedValue({ owed: false, count: 0 })
  store.signOutAll.mockReset().mockResolvedValue({ owed: false, count: 0 })
  store.setUser.mockReset()
  store.adoptProfile.mockReset()
  store.unsynced = { owed: false, count: 0 }
  store.kept = []
  useStore.setState({
    sync: sync('ok', { lastSynced: Date.now() - 5 * 60000 }),
    signOut: store.signOut,
    signOutAll: store.signOutAll,
    setUser: store.setUser,
    adoptProfile: store.adoptProfile,
    unsyncedChanges: () => store.unsynced,
    keptChanges: async () => store.kept,
  } as never)
  net.answers['GET /api/account/passkeys'] = LIST
  net.answers['GET /api/account/password'] = { set: false, passkeys: 2 }
})
afterEach(() => unmountAll())

describe('Server & sync', () => {
  it('a browser with a server error shows the HTTP code; one that never synced here says so', async () => {
    useStore.setState({ sync: sync('error', { pending: true, lastError: { status: 502, code: 'http' } }) as never })
    store.unsynced = { owed: true, count: 1 }
    const host = await page()
    const status = rowTitled(section(host, 'Server & sync') as HTMLElement, 'Server error (HTTP 502)')
    expect(status?.textContent).toContain('Not synced with this server yet')
    expect(status?.textContent).toContain('Not on your server yet: 1 change')
    expect(section(host, 'Server & sync')?.textContent).toContain('gym.example.com')
    expect(section(host, 'Server & sync')?.textContent).toContain('Signed in as andi')
    // The browser's account rows follow in their own section.
    expect(rowTitled(host, 'Sign out')).toBeTruthy()
  })

  it('while everything is fine, a change still in its debounce is not counted as waiting', async () => {
    store.unsynced = { owed: true, count: 1 }
    const host = await page()
    expect(rowTitled(host, 'All synced')?.textContent).not.toContain('Not on your server yet')
  })

  it('signed in as another account, the changes kept for the first are listed in the block', async () => {
    useStore.setState({ user: { id: 'u2', name: 'bea' } })
    store.kept = [{ server: BASE, uid: 'u1', name: 'andi', at: 1 }]
    const host = await page()
    expect(rowTitled(section(host, 'Server & sync') as HTMLElement, 'Changes kept for andi')).toBeTruthy()
  })

  it('"Sign in" after the server ended the session asks which way; the passkey is one tap on it', async () => {
    useStore.setState({ sync: sync('auth', { auth: true, pending: true, lastError: { status: 401 } }) as never })
    net.passkeyLogin.mockResolvedValue({ id: ID, name: 'andi' })
    const host = await page()
    await tapRow(section(host, 'Server & sync') as HTMLElement, 'Sign in')
    expect(net.passkeyLogin).not.toHaveBeenCalled()
    const sheet = topSheet()
    await click(sheet, 'Sign in with passkey')
    expect(net.passkeyLogin).toHaveBeenCalledTimes(1)
  })
})

describe('leaving the server', () => {
  it('Sign out asks first, then signs out here only and goes home; Cancel does nothing', async () => {
    const host = await page()
    await tapRow(host, 'Sign out')
    let sheet = topSheet()
    expect(sheet.querySelector('h3')?.textContent).toBe('Sign out?')
    expect(sheet.textContent).toContain('First it checks that the server has every change.')
    await click(sheet, 'Cancel')
    expect(store.signOut).not.toHaveBeenCalled()
    await tapRow(host, 'Sign out')
    sheet = topSheet()
    await click(sheet, 'Sign out')
    expect(store.signOut).toHaveBeenCalledTimes(1)
    expect(store.signOutAll).not.toHaveBeenCalled()
    expect(navs).toEqual(['/home'])
  })

  it('Sign out everywhere ends every session, says so and goes home', async () => {
    const host = await page()
    await tapRow(host, 'Sign out everywhere')
    const sheet = topSheet()
    expect(sheet.querySelector('h3')?.textContent).toBe('Sign out everywhere?')
    expect(sheet.textContent).toContain('Your passkeys keep working')
    await click(sheet, 'Sign out everywhere')
    expect(store.signOutAll).toHaveBeenCalledTimes(1)
    expect(store.signOut).not.toHaveBeenCalled()
    expect(navs).toEqual(['/home'])
    expect(net.toast).toHaveBeenCalledWith('Signed out on all devices')
  })

  it('a running workout is named in the question, and a stash is said after', async () => {
    useStore.setState({ S: { ...useStore.getState().S, active: { id: 'w' } } as never })
    store.signOut.mockResolvedValue({ owed: true, count: 1, stashed: true })
    const host = await page()
    await tapRow(host, 'Sign out')
    const sheet = topSheet()
    expect(sheet.textContent).toContain('You have a workout running.')
    await click(sheet, 'Sign out')
    expect(net.toast).toHaveBeenCalledWith(expect.stringMatching(/kept on this device/))
  })

  it('a browser the server refuses is told to sign in again, next to the button that does', async () => {
    useStore.setState({
      config: {},
      sync: sync('auth', { auth: true, pending: true, lastError: { status: 401, code: 'auth' } }) as never,
    })
    store.signOut.mockResolvedValueOnce({ owed: true, count: 2 })
    const host = await page()
    await tapRow(host, 'Sign out')
    await click(topSheet(), 'Sign out')
    await settle()
    const sheet = topSheet()
    expect(sheet.textContent).toContain('Sign in again, or export a backup first.')
    expect(sheet.textContent).not.toContain('Try again')
    expect(button(sheet, 'Sign in with passkey')).toBeTruthy()
    expect(navs).toEqual([]) // nothing left yet
  })
})

describe('passkeys and another device', () => {
  it('a signed-in browser lists its passkeys and offers a code for another device, in Account', async () => {
    const host = await page()
    const account = section(host, 'Account') as HTMLElement
    expect(titles(account)).toEqual(expect.arrayContaining(['Passkeys', 'Add another device']))
    expect(rowTitled(account, 'Passkeys')?.textContent).toContain('2 passkeys')
    // Above the password, which is about another way in.
    const order = titles(account)
    expect(order.indexOf('Add another device')).toBeLessThan(order.indexOf('Password'))
  })

  it('a guest gets neither, and nothing is asked', async () => {
    useStore.setState({ user: null, sync: LOCAL_SYNC })
    const host = await page()
    expect(titles(host)).not.toContain('Passkeys')
    expect(titles(host)).not.toContain('Add another device')
    expect(asked('/api/account/passkeys')).toBe(0)
  })

  it('a server without the list shows neither row', async () => {
    net.answers['GET /api/account/passkeys'] = {}
    const host = await page()
    expect(titles(host)).not.toContain('Passkeys')
    expect(titles(host)).not.toContain('Add another device')
    expect(titles(section(host, 'Account') as HTMLElement)).toContain('Password')
  })

  // Settings opened while the server was down: both reads failed, and the rows stayed missing
  // until Settings was opened again, even with the block above saying "All synced".
  it('rows that found the server down come back once the store hears from it, and rows that loaded are not asked again', async () => {
    net.answers['GET /api/account/passkeys'] = fail(502)
    net.answers['GET /api/account/password'] = fail(502)
    const host = await page()
    expect(titles(section(host, 'Account') as HTMLElement)).not.toContain('Passkeys')
    expect(titles(section(host, 'Account') as HTMLElement)).not.toContain('Password')
    net.answers['GET /api/account/passkeys'] = LIST
    net.answers['GET /api/account/password'] = { set: false, passkeys: 2 }
    bump() // a check that found both sides in step
    await settle()
    expect(titles(section(host, 'Account') as HTMLElement)).toEqual(
      expect.arrayContaining(['Passkeys', 'Add another device', 'Password']),
    )
    expect(asked('/api/account/passkeys')).toBe(2)
    expect(asked('/api/account/password')).toBe(2)
    bump()
    await settle()
    expect(asked('/api/account/passkeys')).toBe(2)
    expect(asked('/api/account/password')).toBe(2)
  })

  it('a refusal is an answer: a row the server turned down is not asked for on every sync', async () => {
    net.answers['GET /api/account/passkeys'] = fail(404)
    const host = await page()
    bump()
    await settle()
    expect(titles(host)).not.toContain('Passkeys')
    expect(asked('/api/account/passkeys')).toBe(1)
  })

  it('a change to the passkeys reads the list and the password row again', async () => {
    const host = await page()
    expect(asked('/api/account/passkeys')).toBe(1)
    expect(asked('/api/account/password')).toBe(1)
    await tapRow(section(host, 'Account') as HTMLElement, 'Passkeys')
    const list = topSheet()
    await settle()
    interact(() =>
      [...list.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.startsWith('Laptop'))?.click(),
    )
    await settle()
    net.answers['POST /api/account/passkeys/rename'] = LIST
    await submit(topSheet())
    expect(net.calls.filter((c) => c.path === '/api/account/passkeys/rename')).toHaveLength(1)
    expect(asked('/api/account/passkeys')).toBe(3) // Settings, the sheet, and Settings again
    expect(asked('/api/account/password')).toBe(2)
  })
})

describe('password sign-in', () => {
  it('a signed-in browser gets a Password row in Account, and none on an instance without it', async () => {
    const host = await page()
    expect(titles(section(host, 'Account') as HTMLElement)).toContain('Password')
    expect(rowTitled(host, 'Password')?.textContent).toContain(
      'Not set. Handy for signing in where passkeys don’t work.',
    )
    unmountAll()
    useStore.setState({ config: null })
    const off = await page()
    expect(titles(section(off, 'Account') as HTMLElement)).not.toContain('Password')
  })

  it('a guest in a browser without passkeys can create a profile and sign in with a password', async () => {
    useStore.setState({ user: null, sync: LOCAL_SYNC })
    net.webauthn = false
    const host = await page()
    expect(titles(section(host, 'Account') as HTMLElement)).toEqual(['Create new profile', 'Sign in with password'])
    await tapRow(host, 'Sign in with password')
    expect(topSheet().querySelector('h3')?.textContent).toBe('Sign in with password')
    unmountAll()
    useStore.setState({ config: null })
    const off = await page()
    expect(titles(section(off, 'Account') as HTMLElement)).toEqual(['Passkeys not supported in this browser.'])
  })

  // A guest who chose "Continue without account" in a browser that can make passkeys only had
  // the passkey ways in here: no password profile, no code from another device.
  it('a guest in a passkey browser can also create a password profile or use a code from another device', async () => {
    useStore.setState({ user: null, sync: LOCAL_SYNC })
    const host = await page()
    const account = section(host, 'Account') as HTMLElement
    expect(titles(account)).toEqual([
      'Create passkey profile',
      'Sign in with passkey',
      'Create profile with a password',
      'Sign in with password',
      'Use a code from your other device',
    ])
    await tapRow(account, 'Create profile with a password')
    const sheet = topSheet()
    expect(sheet.querySelector('h3')?.textContent).toBe('Create your profile')
    expect(sheet.querySelector('input[name="new-password"]')).toBeTruthy()
    await tapRow(account, 'Use a code from your other device')
    expect(topSheet().querySelector('h3')?.textContent).toBe('Add this device')
    unmountAll()
    useStore.setState({ config: null })
    const off = await page()
    expect(titles(section(off, 'Account') as HTMLElement)).toEqual([
      'Create passkey profile',
      'Sign in with passkey',
      'Use a code from your other device',
    ])
  })
})

/* Settings → Account ID (#219): the signed-in account's id, small, one tap to copy. */
describe('Account ID', () => {
  let writeText: Mock<(t: string) => Promise<void>>
  beforeEach(() => {
    writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  })
  const idRow = (host: ParentNode) => rowTitled(host, 'Account ID')

  it('a signed-in browser shows the id under Account, and a tap copies it', async () => {
    const host = await page()
    const row = idRow(section(host, 'Account') as HTMLElement)
    expect(row?.querySelector('.acct-id')?.textContent).toBe(ID)
    await tapRow(host, 'Account ID')
    expect(writeText).toHaveBeenCalledWith(ID)
    expect(net.toast).toHaveBeenCalledWith('Account ID copied')
  })

  it('a clipboard that refuses says nothing, and the id stays on screen', async () => {
    writeText.mockImplementation(() => Promise.reject(new Error('denied')))
    const host = await page()
    await tapRow(host, 'Account ID')
    expect(net.toast).not.toHaveBeenCalled()
    expect(idRow(host)?.textContent).toContain(ID)
  })

  it('plain http without the Clipboard API still copies it, the way a selection copy does', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    const execCommand = vi.fn(() => true)
    Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true })
    try {
      const host = await page()
      await tapRow(host, 'Account ID')
      expect(execCommand).toHaveBeenCalledWith('copy')
      expect(net.toast).toHaveBeenCalledWith('Account ID copied')
    } finally {
      Reflect.deleteProperty(document, 'execCommand')
    }
  })

  it('a guest has no account, no id, and no delete row', async () => {
    useStore.setState({ user: null, sync: LOCAL_SYNC })
    const host = await page()
    expect(idRow(host)).toBeUndefined()
    expect(rowTitled(host, 'Delete my account')).toBeUndefined()
  })
})
