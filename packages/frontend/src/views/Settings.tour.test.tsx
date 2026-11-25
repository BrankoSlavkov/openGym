import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Settings → About & updates → Tutorials: the app tour from the top (Show the tour again) and the
// four tutorials, from anywhere, but not over a running workout (the tour's practice session and
// the tutorials' copies would stand in for the real one).
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
import { tourState, closeTour, markTourDone, markTutorialDone } from '../lib/tour.ts'
import { searchSettings } from './settings-pages.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'


const mocks = vi.hoisted(() => {
  const state = { toast: vi.fn(), S: null as import('../lib/domain-types.ts').AppState | null ,
snapshot: () => ({
    S: state.S,
    user: null,
    update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
      const next = structuredClone(state.S)
      mut(requiredTestValue(next))
      state.S = next
    },
    replaceState: vi.fn(),
    setUser: vi.fn(),
    pullState: vi.fn(),
    pushState: vi.fn(),
    signOut: vi.fn(),
    signOutAll: vi.fn(),
    resetDemo: vi.fn(),
  }),
}

  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const toast = (mocks.toast = vi.fn())
  const snap = () => ({ toast, openSheet: vi.fn() })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(),
  webauthnOK: () => false,
  passkeyLogin: vi.fn(),
  passkeyRegister: vi.fn(),
  IS_ANDROID: false,
}))
vi.mock('../lib/push.ts', () => ({
  pushSupported: () => false,
  enablePush: vi.fn(),
  disablePush: vi.fn(),
  sendTestPush: vi.fn(),
}))
vi.mock('../lib/wakelock.ts', () => ({ wakeLockSupported: () => false }))
vi.mock('../sheets.tsx', () => ({
  loadStarterPlan: vi.fn(),
  starterPlanSheet: vi.fn(),
  confirmSheet: vi.fn(),
  equipmentProfileSheet: vi.fn(),
}))

// The Settings view reads the build-time version constant at render time.
globalThis.__APP_VERSION__ ??= 'test'

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  mocks.S = { unit: 'kg', restSec: 90, workouts: [], routines: [], exWeights: {}, active: null }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  closeTour()
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  closeTour()
  localStorage.clear()
})

const row = (title = 'Show the tour again') =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((b) => b.querySelector<HTMLElement>('.lrow-t')?.textContent === title)

describe('Settings: Show the tour again', () => {
  it('starts the tour from the top, also after it was seen', () => {
    markTourDone()
    void interact(() => root.render(<Settings page="about" />))
    void interact(() => requiredTestValue(row()).click())
    expect(tourState()).toEqual({ kind: 'run', at: null })
  })
  it('waits for a running workout to end', () => {
    requiredTestValue(mocks.S).active = { id: 'a', entries: [] }
    void interact(() => root.render(<Settings page="about" />))
    void interact(() => requiredTestValue(row()).click())
    expect(tourState()).toBe(null)
    expect(mocks.toast).toHaveBeenCalledWith('Finish your workout first, then the tour is all yours.')
  })
})

describe('Settings: Tutorials', () => {
  it('lists the tour and the four tutorials together, under one heading', () => {
    void interact(() => root.render(<Settings page="about" />))
    const sect = [...host.querySelectorAll<HTMLElement>('.sect')].find((x) => x.textContent.includes('Tutorials'))
    expect([...requiredTestValue(sect).querySelectorAll<HTMLElement>('.lrow-t')].map((x) => x.textContent)).toEqual([
      'Show the tour again',
      'Build your first plan',
      'Create your own exercise',
      'Edit your data',
      'Export & import',
    ])
  })
  it('each runs its own tutorial, and one seen to the end says Done', () => {
    markTutorialDone('edit')
    void interact(() => root.render(<Settings page="about" />))
    expect(requiredTestValue(row('Edit your data')).textContent).toContain('Done')
    expect(requiredTestValue(row('Build your first plan')).textContent).not.toContain('Done')
    void interact(() => requiredTestValue(row('Build your first plan')).click())
    expect(tourState()).toEqual({ kind: 'run', at: null, flow: 'plan' })
    closeTour()
    void interact(() => requiredTestValue(row('Export & import')).click())
    expect(tourState()).toEqual({ kind: 'run', at: null, flow: 'backup' })
  })
  it('a tutorial waits for a running workout too', () => {
    requiredTestValue(mocks.S).active = { id: 'a', entries: [] }
    void interact(() => root.render(<Settings page="about" />))
    void interact(() => requiredTestValue(row('Create your own exercise')).click())
    expect(tourState()).toBe(null)
  })
  it('the search still finds the tour by its old name, and the tutorials by theirs', () => {
    const ctx = {}
    expect(
      searchSettings('Show the tour again', ctx).some((h) => h.title === 'Show the tour again' && h.page === 'about'),
    ).toBe(true)
    expect(searchSettings('tour', ctx).some((h) => h.title === 'Show the tour again')).toBe(true)
    expect(searchSettings('tutorial', ctx).map((h) => h.title)).toEqual(
      expect.arrayContaining(['Show the tour again', 'Build your first plan', 'Edit your data', 'Export & import']),
    )
  })
})
