/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
/* The connection indicator (Solid): every way the app can be without its server gets a line that stays
   while the condition lasts — offline, an error with its HTTP code, a server that refuses this
   device, an answer that is not RepLedger's, a guest in a browser — and says what to do about it.
   Never in the public demo, and a change merely
   waiting for its push does not flash it. The store is a stand-in: its `sync` is what each test
   sets, and a test draws the banner again after changing it; connection-core.ts (the words and the
   actions) is the real one. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const { mocks, sync, network, resetMocks } = await vi.hoisted(() => import('./sync-banner.test-util.ts'))
vi.mock('../store/useStore.ts', async () => (await import('./sync-banner.test-util.ts')).storeModule())
vi.mock('../store/useUI.ts', async () => (await import('./sync-banner.test-util.ts')).uiModule())
vi.mock('../lib/nav.ts', async () => (await import('./sync-banner.test-util.ts')).navModule())
vi.mock('../lib/demo.ts', async () => (await import('./sync-banner.test-util.ts')).demoModule())
vi.mock('../lib/api.ts', async () => (await import('./sync-banner.test-util.ts')).apiModule())
vi.mock('../sheets.tsx', () => ({ askAddDeviceData: vi.fn() }))

import { requiredTestValue } from '../test-required.ts'
import SyncBanner from './SyncBanner.solid.tsx'
import { connectionView, PENDING_GRACE_MS } from './connection-core.ts'
import { createConnectionTrouble } from './create-connection.solid.ts'
import { signInAgain } from './account/server-leave.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  resetMocks()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

const render = () => interact(() => root.render(() => <SyncBanner signIn={signInAgain} />))
const bar = () => host.querySelector<HTMLElement>('.conn-bar')
const text = () => host.querySelector<HTMLElement>('.conn-t')?.textContent || null
const button = () => host.querySelector<HTMLButtonElement>('button.conn')
const label = () => host.querySelector<HTMLElement>('.conn-a')?.textContent || null
const conn = () => document.documentElement.style.getPropertyValue('--conn')

describe('connected and in step', () => {
  it('shows nothing, and leaves the page its full height', () => {
    render()
    expect(bar()).toBeNull()
    expect(conn()).toBe('')
  })

  // QA, v1.3.9: with nothing waiting, the line came only with the next sync attempt, some 17 s
  // after the browser said it was offline, and Settings said "All synced" until then.
  it('the device going offline is said at once, not at the next sync attempt, and goes when it is back', async () => {
    render()
    expect(bar()).toBeNull()
    interact(() => network(false))
    expect(text()).toBe('Offline. Showing the last copy synced with the server.')
    expect(requiredTestValue(bar()).className).toContain('off')
    expect(label()).toBe('Try again')
    expect(requiredTestValue(connectionView(sync('ok'), { online: false })).line).toBe(
      'Offline. The server can’t be reached',
    )
    interact(() => network(true))
    expect(bar()).toBeNull()
  })

  it('a change waiting while the device is offline says it is kept here, after the same grace as ever', () => {
    vi.useFakeTimers()
    network(false)
    mocks.sync = sync('pending', { pending: true })
    render()
    expect(bar()).toBeNull()
    interact(() => {
      vi.advanceTimersByTime(PENDING_GRACE_MS)
    })
    expect(text()).toBe('Offline. Your changes are saved on this device and sync when you’re back online.')
  })
})

describe('not connected — it says so, and what to do', () => {
  it('offline with changes waiting: kept on this device, and a retry that reports back', async () => {
    network(false)
    mocks.sync = sync('offline', { offline: true, pending: true, lastError: { status: 0, code: 'network' } })
    render()
    expect(text()).toBe('Offline. Your changes are saved on this device and sync when you’re back online.')
    expect(requiredTestValue(bar()).className).toContain('off')
    expect(label()).toBe('Try again')
    // Its row's height is what the page and the pinned headers leave free.
    expect(conn()).not.toBe('')
    await interactAsync(async () => {
      requiredTestValue(button()).click()
    })
    expect(mocks.syncNow).toHaveBeenCalledTimes(1)
    expect(mocks.toast).toHaveBeenCalledWith('Offline. The server can’t be reached')
  })

  it('offline with nothing waiting: the copy on screen is the last synced one', () => {
    network(false)
    mocks.sync = sync('offline', { offline: true, lastError: { status: 0, code: 'timeout' } })
    render()
    expect(text()).toBe('Offline. Showing the last copy synced with the server.')
  })

  // A proxy answering 502 without a CORS header fails fetch exactly as no network does; the phone
  // was online and still read "Offline … sync when you are back online" (Android QA, v1.3.9).
  it('the server out of reach while the device is online is the server, not the device', async () => {
    mocks.sync = sync('offline', { offline: true, pending: true, lastError: { status: 0, code: 'network' } })
    render()
    expect(text()).toBe(
      'Your server can’t be reached. Your changes are saved on this device and sync once it answers again.',
    )
    expect(requiredTestValue(bar()).className).toContain('off')
    expect(label()).toBe('Try again')
    await interactAsync(async () => {
      requiredTestValue(button()).click()
    })
    expect(mocks.toast).toHaveBeenCalledWith('The server cannot be reached')
  })

  it('with nothing waiting it shows the last copy, and the words follow the network as it goes and comes', () => {
    mocks.sync = sync('offline', { offline: true, lastError: { status: 0, code: 'network' } })
    render()
    expect(text()).toBe('Your server can’t be reached. Showing the last copy synced with it.')
    interact(() => network(false))
    expect(text()).toBe('Offline. Showing the last copy synced with the server.')
    interact(() => network(true))
    expect(text()).toBe('Your server can’t be reached. Showing the last copy synced with it.')
  })

  it('a server error carries its HTTP code, for whoever runs the server', () => {
    mocks.sync = sync('error', { pending: true, lastError: { status: 502, code: 'http' } })
    render()
    expect(text()).toBe('Your server answered with an error (HTTP 502). Your changes are kept here.')
    expect(requiredTestValue(bar()).className).toContain('bad')
  })

  it("an answer that is not RepLedger's (a proxy's login page) is named as such", () => {
    mocks.sync = sync('error', { lastError: { status: 200, code: 'bad-response' } })
    render()
    expect(text()).toBe(
      'Your server’s address answered with something other than RepLedger (HTTP 200). Your changes are kept here.',
    )
  })

  it('browser refused mid-session: "Sign in" is the passkey, right there', async () => {
    mocks.sync = sync('auth', { auth: true, pending: true, lastError: { status: 401, code: 'auth' } })
    render()
    expect(text()).toBe('Your server no longer accepts this browser. Your changes are kept here.')
    expect(label()).toBe('Sign in')
    await interactAsync(async () => {
      requiredTestValue(button()).click()
    })
    expect(mocks.passkeyLogin).toHaveBeenCalledTimes(1)
  })

  it('on the sign-in screen after the server ended the session, it says the changes are still here', () => {
    mocks.user = null
    mocks.sync = sync('auth', { auth: true, lastError: { status: 401, code: 'auth' } })
    render()
    expect(text()).toBe('Your server no longer accepts this browser. Your changes are kept here.')
  })
})

// #454: a device kept local on purpose read "not connected to a server" on every screen, for good.
// The quiet line has an × that hides it; a problem with a server never gets one.
describe('hiding the no-server line', () => {
  const close = () => host.querySelector<HTMLElement>('.conn-x')

  it('a guest in a browser: the × hides the line, and Settings is not opened by it', () => {
    mocks.user = null
    mocks.guest = true
    mocks.sync = sync('local')
    render()
    interact(() => requiredTestValue(close()).click())
    expect(mocks.navs).toEqual([])
    render()
    expect(bar()).toBeNull()
  })

  it('a profile without the key still shows the line', () => {
    Object.assign(mocks, {
      user: null,
      guest: true,
      sync: sync('local'),
      S: {} as import('../lib/domain-types.ts').AppState,
    })
    render()
    expect(bar()).not.toBeNull()
  })

  it('hidden, a problem with a server still shows, and has no × of its own', () => {
    mocks.S = { connLocal: false }
    for (const [st, extra] of [
      ['offline', { pending: true }],
      ['error', { lastError: { status: 502 } }],
      ['auth', {}],
      ['held', {}],
    ]) {
      mocks.sync = sync(String(st), typeof extra === 'object' ? extra : {})
      render()
      expect(bar(), String(st)).not.toBeNull()
      expect(close(), String(st)).toBeNull()
    }
  })
})

// Review of 771184c9: while a sign-in's question held sync, the screens said nothing at all.
