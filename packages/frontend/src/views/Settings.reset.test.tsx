import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

// "Reset everything" is one dialog with two truths. A guest's data lives in this browser only.
// A signed-in profile pushes the empty state to the server like any other change, so the wipe
// reaches every device that syncs with it — and the Coach's own file on the server has to go too.
const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null, user: null as null | { uid: string; name: string; } ,
replaceState: vi.fn(),
resetEverything: vi.fn(),
confirmSheet: vi.fn<typeof import('../sheets.tsx').confirmSheet>(),
forgetCoach: vi.fn(() => Promise.resolve({ ok: true })),
api: vi.fn((_path: string, _opts?: { method: string; body: string }) => Promise.resolve({ ok: true })),
toast: vi.fn(),
snapshot: () => ({
    S: state.S,
    user: state.user,
    update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
      const next = structuredClone(state.S)
      mut(requiredTestValue(next))
      state.S = next
    },
    replaceState: state.replaceState,
    resetEverything: state.resetEverything,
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
  return { useStore, DEF: { reminder: { time: '17:30' }, workouts: [] }, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({ toast: (...a: Parameters<NonNullable<typeof mocks.toast>>) => mocks.toast(...a), openSheet: vi.fn() })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/api.ts', () => ({
  api: (...a: Parameters<NonNullable<typeof mocks.api>>) => mocks.api(...a),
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
vi.mock('../lib/coach-api.ts', () => ({ forgetCoach: (...a: Parameters<NonNullable<typeof mocks.forgetCoach>>) => mocks.forgetCoach(...a) }))
vi.mock('../sheets.tsx', () => ({
  starterPlanSheet: vi.fn(),
  confirmSheet: (...a: Parameters<NonNullable<typeof mocks.confirmSheet>>) => mocks.confirmSheet(...a),
  equipmentProfileSheet: vi.fn(),
  menuSheet: vi.fn(),
}))

globalThis.__APP_VERSION__ ??= 'test'

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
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
  mocks.user = null
  mocks.replaceState.mockClear()
  mocks.resetEverything.mockClear()
  mocks.confirmSheet.mockClear()
  mocks.forgetCoach.mockClear()
  mocks.api.mockClear()
  mocks.toast.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const mount = () => act(() => root.render(<Settings page="data" />))
const resetRow = () => [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes('Reset everything'))
const openDialog = () => {
  act(() => {
    requiredTestValue(resetRow()).click()
  })
  expect(mocks.confirmSheet).toHaveBeenCalledTimes(1)
  return mocks.confirmSheet.mock.calls[0][0]
}
const serverForgetCalls = () => mocks.api.mock.calls.filter(([path]) => path === '/api/coach/forget')

describe('Settings — reset everything', () => {
  it('guest: says the wipe is local, resets to the defaults, never calls the Coach', () => {
    void mount()
    const dialog = openDialog()
    expect(dialog.title).toBe('Reset everything?')
    expect(dialog.message).toBe(
      'Deletes your plan, workouts, body weight, photos and videos on this device. This cannot be undone.',
    )
    act(() => {
      requiredTestValue(dialog.onConfirm)()
    })
    // the store's reset: the empty copy, stamped (useStore resetEverything)
    expect(mocks.resetEverything).toHaveBeenCalledTimes(1)
    expect(serverForgetCalls()).toHaveLength(0)
    expect(mocks.forgetCoach).not.toHaveBeenCalled()
    expect(mocks.toast).toHaveBeenCalledWith('All data reset')
  })

  it('signed in: says the wipe reaches the server and every device, and forgets the Coach on the server too', () => {
    mocks.user = { uid: 'u1', name: 'Ana' }
    void mount()
    const dialog = openDialog()
    expect(dialog.message).toBe(
      'Deletes your plan, workouts, body weight, photos and videos from your profile on this server and on every signed-in device. This cannot be undone.',
    )
    act(() => {
      requiredTestValue(dialog.onConfirm)()
    })
    expect(serverForgetCalls()).toHaveLength(1)
    expect(serverForgetCalls()[0][1]).toEqual({ method: 'POST', body: '{}' })
    expect(mocks.forgetCoach).not.toHaveBeenCalled() // no device Coach here
    expect(mocks.resetEverything).toHaveBeenCalledTimes(1)
    expect(mocks.toast).toHaveBeenCalledWith('All data reset')
  })

  it('signed in: a failing Coach call does not block the reset', async () => {
    mocks.user = { uid: 'u1', name: 'Ana' }
    mocks.api.mockRejectedValueOnce(new Error('offline'))
    void mount()
    const dialog = openDialog()
    await act(async () => {
      requiredTestValue(dialog.onConfirm)()
      await Promise.resolve()
    })
    expect(serverForgetCalls()).toHaveLength(1)
    expect(mocks.resetEverything).toHaveBeenCalledTimes(1)
    expect(mocks.toast).toHaveBeenCalledWith('All data reset')
  })
})

describe('Settings — footer', () => {
  it('links the source code to its home on GitHub, on About & updates', () => {
    void act(() => root.render(<Settings page="about" />))
    const link = [...host.querySelectorAll<HTMLAnchorElement>('a')].find((a) => a.textContent === 'Source code')
    expect(requiredTestValue(link).getAttribute('href')).toBe('https://github.com/DuarteSantos8/openGym')
  })
})
