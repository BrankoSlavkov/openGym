/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The connection indicator (Solid), continued: an open sign-in question, the demo, the grace
// period for a change waiting, and Settings → "Show connection status" off with its dot.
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

describe('a sign-in waiting for its question', () => {
  it('says nothing syncs until it is answered, and the tap runs Sync now, which asks it', () => {
    mocks.sync = sync('held')
    render()
    expect(text()).toBe(
      'Nothing syncs until you say whether this device’s workouts go into your profile. Tap to answer.',
    )
    expect(requiredTestValue(connectionView(sync('held'))).line).toBe(
      'Waiting for your answer about this device’s workouts',
    )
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
    render()
    expect(bar()).toBeNull()
  })
})

describe('a change waiting while the server is reachable', () => {
  it('does not flash: only a wait longer than the grace period is shown', () => {
    vi.useFakeTimers()
    mocks.sync = sync('pending', { pending: true })
    render()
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
    render()
    interact(() => {
      vi.advanceTimersByTime(PENDING_GRACE_MS / 2)
    })
    mocks.sync = sync('ok', { lastSynced: Date.now() })
    render()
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
  const Probe = () => {
    const trouble = createConnectionTrouble()
    return <i class="probe" data-trouble={String(trouble())} />
  }
  const both = () =>
    interact(() =>
      root.render(() => (
        <>
          <SyncBanner signIn={signInAgain} />
          <Probe />
        </>
      )),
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
      both()
      expect(bar(), String(st)).not.toBeNull()
      expect(conn(), String(st)).not.toBe('')
      mocks.S = { connStatus: false }
      both()
      expect(bar(), String(st)).toBeNull()
      expect(conn(), String(st)).toBe('')
    }
  })

  it('an older profile without the setting still shows it', () => {
    mocks.S = {}
    mocks.sync = sync('offline', { pending: true })
    both()
    expect(bar()).not.toBeNull()
    expect(trouble()).toBe(false)
  })

  it('a dot for offline, an error, a refusal and an open sign-in question', () => {
    mocks.S = { connStatus: false }
    for (const st of ['offline', 'error', 'auth', 'held']) {
      mocks.sync = sync(st, st === 'error' ? { lastError: { status: 500 } } : {})
      both()
      expect(trouble(), st).toBe(true)
    }
    mocks.sync = sync('ok')
    both()
    expect(trouble()).toBe(false)
  })

  it('a change waiting gets the dot only after the grace period', () => {
    vi.useFakeTimers()
    mocks.S = { connStatus: false }
    mocks.sync = sync('pending', { pending: true })
    both()
    expect(trouble()).toBe(false)
    interact(() => {
      vi.advanceTimersByTime(PENDING_GRACE_MS + 100)
    })
    expect(trouble()).toBe(true)
  })

  it('never for a guest: no server is a choice, not a fault', () => {
    mocks.S = { connStatus: false }
    Object.assign(mocks, { user: null, guest: true, sync: sync('local') })
    both()
    expect(trouble()).toBe(false)
  })

  it('no dot while the bar is on: it already says so', () => {
    mocks.S = { connStatus: true }
    mocks.sync = sync('offline', { pending: true })
    both()
    expect(bar()).not.toBeNull()
    expect(trouble()).toBe(false)
  })
})
