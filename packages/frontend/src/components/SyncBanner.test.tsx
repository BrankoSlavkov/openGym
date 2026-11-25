import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import SyncBanner, { PENDING_GRACE_MS, useConnectionTrouble } from './SyncBanner.tsx'
import { connectionView } from './ServerSync.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


/* The connection indicator: every way the app can be without its server gets a line that stays
   while the condition lasts — offline, an error with its HTTP code, a server that refuses this
   device, an answer that is not openGym's, a guest in a browser — and says what to do about it.
   Never in the public demo, and a change merely
   waiting for its push does not flash it. The store is a stand-in: its `sync` is what each test
   sets; ServerSync.tsx (the words and the actions) is the real one. */
const mocks = vi.hoisted(() => {
  const state = {
    DEMO: false,
    webauthn: true,
    user: null,
    guest: false,
    sync: null as import('../store/useStore.ts').SyncInfo | null,
    S: {} as import('../lib/domain-types.ts').AppState,
    sheets: [] as { render: (close: () => void) => React.ReactNode; opts?: import('../store/useUI.ts').SheetOptions }[],
    navs: [] as string[],

toast: vi.fn(),
syncNow: vi.fn(async () => state.sync),
passkeyLogin: vi.fn(async () => ({ id: 'u1', name: 'andi' })),
update: vi.fn((mut) => {
    state.S = { ...state.S }
    mut(state.S)
  }),
snapshot: () => ({
    S: state.S,
    user: state.user,
    sync: state.sync,
    isGuest: () => state.guest,
    syncNow: state.syncNow,
    update: state.update,
    setUser: vi.fn(),
    adoptProfile: vi.fn(async () => ({})),
  }),
}





  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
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
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => (to: string) => mocks.navs.push(to) }))
vi.mock('../lib/demo.ts', () => ({
  get DEMO() {
    return mocks.DEMO
  },
}))
vi.mock('../lib/api.ts', () => ({ webauthnOK: () => mocks.webauthn, passkeyLogin: (...a: Parameters<NonNullable<typeof mocks.passkeyLogin>>) => mocks.passkeyLogin(...a) }))
vi.mock('../sheets.tsx', () => ({ askAddDeviceData: vi.fn() }))

const BASE = 'https://gym.example.com'
const sync = (status: string, extra: Omit<Partial<import('../store/useStore.ts').SyncInfo>, 'lastError'> & { lastError?: { status: number; code?: string }; user?: null; guest?: boolean } = {}): import('../store/useStore.ts').SyncInfo => ({
  status: status as import('../store/useStore.ts').SyncInfo['status'],
  held: false,
  offline: false,
  pending: false,
  auth: false,
  lastSynced: 0,
  server: BASE,
  ...extra,
  lastError: extra.lastError ? { ...extra.lastError, code: extra.lastError.code || '' } : null,
})

// Whether the device has a network (navigator.onLine), and the event that says it changed.
const network = (on: boolean) => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => on })
  window.dispatchEvent(new Event(on ? 'online' : 'offline'))
}

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  network(true)
  Object.assign(mocks, {
    DEMO: false,
    webauthn: true,
    user: { id: 'u1', name: 'andi' },
    guest: false,
    sync: sync('ok'),
    S: {} as import('../lib/domain-types.ts').AppState,
  })
  mocks.sheets.length = 0
  mocks.navs.length = 0
  mocks.toast.mockClear()
  mocks.syncNow.mockClear()
  mocks.passkeyLogin.mockClear()
  mocks.update.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

const render = () => interact(() => root.render(<SyncBanner />))
const bar = () => host.querySelector<HTMLElement>('.conn-bar')
const text = () => host.querySelector<HTMLElement>('.conn-t')?.textContent || null
const button = () => host.querySelector<HTMLButtonElement>('button.conn')
const label = () => host.querySelector<HTMLElement>('.conn-a')?.textContent || null
const conn = () => document.documentElement.style.getPropertyValue('--conn')
const openedConnect = () => {
  const s = mocks.sheets.at(-1)
  const r = document.createElement('div')
  document.body.appendChild(r)
  const rr = mountRoot(r)
  interact(() => rr.render(requiredTestValue(s).render(() => {})))
  const el = r.querySelector<HTMLElement>('.connect')
  interact(() => rr.unmount())
  r.remove()
  return el
}

describe('connected and in step', () => {
  it('shows nothing, and leaves the page its full height', () => {
    void render()
    expect(bar()).toBeNull()
    expect(conn()).toBe('')
  })

  // QA, v1.3.9: with nothing waiting, the line came only with the next sync attempt, some 17 s
  // after the browser said it was offline, and Settings said "All synced" until then.
  it('the device going offline is said at once, not at the next sync attempt, and goes when it is back', async () => {
    void render()
    expect(bar()).toBeNull()
    interact(() => network(false))
    expect(text()).toBe('Offline. Showing the last copy synced with the server.')
    expect(requiredTestValue(bar()).className).toContain('off')
    expect(label()).toBe('Try again')
    expect(requiredTestValue(connectionView(sync('ok'), { online: false })).line).toBe('Offline. The server can’t be reached')
    interact(() => network(true))
    expect(bar()).toBeNull()
  })

  it('a change waiting while the device is offline says it is kept here, after the same grace as ever', () => {
    vi.useFakeTimers()
    network(false)
    mocks.sync = sync('pending', { pending: true })
    void render()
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
    void render()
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
    void render()
    expect(text()).toBe('Offline. Showing the last copy synced with the server.')
  })

  // A proxy answering 502 without a CORS header fails fetch exactly as no network does; the phone
  // was online and still read "Offline … sync when you are back online" (Android QA, v1.3.9).
  it('the server out of reach while the device is online is the server, not the device', async () => {
    mocks.sync = sync('offline', { offline: true, pending: true, lastError: { status: 0, code: 'network' } })
    void render()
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
    void render()
    expect(text()).toBe('Your server can’t be reached. Showing the last copy synced with it.')
    interact(() => network(false))
    expect(text()).toBe('Offline. Showing the last copy synced with the server.')
    interact(() => network(true))
    expect(text()).toBe('Your server can’t be reached. Showing the last copy synced with it.')
  })

  it('a server error carries its HTTP code, for whoever runs the server', () => {
    mocks.sync = sync('error', { pending: true, lastError: { status: 502, code: 'http' } })
    void render()
    expect(text()).toBe('Your server answered with an error (HTTP 502). Your changes are kept here.')
    expect(requiredTestValue(bar()).className).toContain('bad')
  })

  it("an answer that is not openGym's (a proxy's login page) is named as such", () => {
    mocks.sync = sync('error', { lastError: { status: 200, code: 'bad-response' } })
    void render()
    expect(text()).toBe(
      'Your server’s address answered with something other than openGym (HTTP 200). Your changes are kept here.',
    )
  })

  it('browser refused mid-session: "Sign in" is the passkey, right there', async () => {
    mocks.sync = sync('auth', { auth: true, pending: true, lastError: { status: 401, code: 'auth' } })
    void render()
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
    void render()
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
    void render()
    void interact(() => requiredTestValue(close()).click())
    expect(mocks.navs).toEqual([])
    void render()
    expect(bar()).toBeNull()
  })

  it('a profile without the key still shows the line', () => {
    Object.assign(mocks, { user: null, guest: true, sync: sync('local'), S: {} as import('../lib/domain-types.ts').AppState })
    void render()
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
      void render()
      expect(bar(), String(st)).not.toBeNull()
      expect(close(), String(st)).toBeNull()
    }
  })
})

// Review of 771184c9: while a sign-in's question held sync, the screens said nothing at all.
describe('a sign-in waiting for its question', () => {
  it('says nothing syncs until it is answered, and the tap runs Sync now, which asks it', () => {
    mocks.sync = sync('held')
    void render()
    expect(text()).toBe(
      'Nothing syncs until you say whether this device’s workouts go into your profile. Tap to answer.',
    )
    expect(requiredTestValue(connectionView(sync('held'))).line).toBe('Waiting for your answer about this device’s workouts')
    interact(() => {
      requiredTestValue(button()).click()
    })
    expect(mocks.syncNow).toHaveBeenCalled()
  })
})

describe('where it never shows', () => {
  it('the public demo, which has no server by design', () => {
    mocks.DEMO = true
    mocks.user = null
    mocks.guest = true
    mocks.sync = sync('local')
    void render()
    expect(bar()).toBeNull()
  })
})

describe('a change waiting while the server is reachable', () => {
  it('does not flash: only a wait longer than the grace period is shown', () => {
    vi.useFakeTimers()
    mocks.sync = sync('pending', { pending: true })
    void render()
    expect(bar()).toBeNull()
    interact(() => {
      vi.advanceTimersByTime(PENDING_GRACE_MS - 100)
    })
    expect(bar()).toBeNull()
    interact(() => {
      vi.advanceTimersByTime(200)
    })
    expect(text()).toBe('Not synced yet. Tap to retry.')
    expect(label()).toBeNull() // the sentence already says "tap to retry"
  })

  it('a push that lands inside the grace period never shows it at all', () => {
    vi.useFakeTimers()
    mocks.sync = sync('pending', { pending: true })
    void render()
    interact(() => {
      vi.advanceTimersByTime(PENDING_GRACE_MS / 2)
    })
    mocks.sync = sync('ok', { lastSynced: Date.now() })
    void render()
    interact(() => {
      vi.advanceTimersByTime(PENDING_GRACE_MS)
    })
    expect(bar()).toBeNull()
    expect(conn()).toBe('')
  })
})

// Settings → "Show connection status" (#369, #330): off hides the bar in every state; a problem
// then shows as a dot (useConnectionTrouble), and a device with no server never gets one.
describe('with the connection status switched off', () => {
  const Probe = () => <i className="probe" data-trouble={String(useConnectionTrouble())} />
  const both = () =>
    interact(() =>
      root.render(
        <>
          <SyncBanner />
          <Probe />
        </>,
      ),
    )
  const trouble = () => $(host, '.probe').dataset.trouble === 'true'

  it('hides the bar whatever it would say, and gives the page its height back', () => {
    for (const [st, extra, who] of [
      ['offline', { pending: true }, {}],
      ['error', { lastError: { status: 502 } }, {}],
      ['auth', {}, {}],
      ['held', {}, {}],
      ['local', {}, { user: null, guest: true }],
    ]) {
      Object.assign(mocks, { user: { id: 'u1', name: 'andi' }, guest: false }, who, {
        sync: sync(String(st), typeof extra === 'object' ? extra : {}),
        S: { connStatus: true },
      })
      void both()
      expect(bar(), String(st)).not.toBeNull()
      expect(conn(), String(st)).not.toBe('')
      mocks.S = { connStatus: false }
      void both()
      expect(bar(), String(st)).toBeNull()
      expect(conn(), String(st)).toBe('')
    }
  })

  it('an older profile without the setting still shows it', () => {
    mocks.S = {}
    mocks.sync = sync('offline', { pending: true })
    void both()
    expect(bar()).not.toBeNull()
    expect(trouble()).toBe(false)
  })

  it('a dot for offline, an error, a refusal and an open sign-in question', () => {
    mocks.S = { connStatus: false }
    for (const st of ['offline', 'error', 'auth', 'held']) {
      mocks.sync = sync(st, st === 'error' ? { lastError: { status: 500 } } : {})
      void both()
      expect(trouble(), st).toBe(true)
    }
    mocks.sync = sync('ok')
    void both()
    expect(trouble()).toBe(false)
  })

  it('a change waiting gets the dot only after the grace period', () => {
    vi.useFakeTimers()
    mocks.S = { connStatus: false }
    mocks.sync = sync('pending', { pending: true })
    void both()
    expect(trouble()).toBe(false)
    interact(() => {
      vi.advanceTimersByTime(PENDING_GRACE_MS + 100)
    })
    expect(trouble()).toBe(true)
  })

  it('never for a guest: no server is a choice, not a fault', () => {
    mocks.S = { connStatus: false }
    Object.assign(mocks, { user: null, guest: true, sync: sync('local') })
    void both()
    expect(trouble()).toBe(false)
  })

  it('no dot while the bar is on: it already says so', () => {
    mocks.S = { connStatus: true }
    mocks.sync = sync('offline', { pending: true })
    void both()
    expect(bar()).not.toBeNull()
    expect(trouble()).toBe(false)
  })
})
