import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
import { bindUI } from '../components/ui.tsx'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

// The missed-workout nudge lives under the workout-day reminder in Settings → Notifications: a
// switch, and once it is on, a tone, only while the reminder itself is on.
const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null, user: { id: 'u1', name: 'One' } ,
snapshot: () => ({
    S: state.S,
    user: state.user,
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
  return {
    useStore,
    DEF: { reminder: { on: false, time: '08:00', tz: null, nudge: false, tone: 'friendly' } },
    hasData: () => false,
  }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({ toast: vi.fn(), openSheet: vi.fn() })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(() => Promise.resolve({})),
  webauthnOK: () => false,
  passkeyLogin: vi.fn(),
  passkeyRegister: vi.fn(),
  IS_ANDROID: false,
}))
vi.mock('../lib/push.ts', () => ({
  pushSupported: () => true,
  syncPushSubscription: () => Promise.resolve(true),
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

globalThis.__APP_VERSION__ ??= 'test'

let sheet: ((close: () => void) => React.ReactNode)|null = null
bindUI({
  getState: () => ({
    openSheet: (render: import('../store/useUI.ts').SheetEntry['render']) => {
      sheet = render
      return { close: () => {} }
    },
  }),
})

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  sheet = null
  mocks.user = { id: 'u1', name: 'One' }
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
    reminder: { on: true, time: '08:00', tz: 'Europe/Zurich' },
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const mount = async () => {
  await act(async () => {
    root.render(<Settings page="reminders" />)
  })
}
const row = (text: string) => [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes(text))
const nudgeRow = () => row('Nudge me when I skip a planned workout')
const toneRow = () => row('Nudge tone')
const toggleNudge = async () => {
  const sw = requiredTestValue(nudgeRow()).querySelector<HTMLInputElement>('input[type=checkbox], button, [role=switch]')
  await act(async () => {
    requiredTestValue(sw).click()
  })
  await mount()
}
const choose = async (label: string|undefined) => {
  act(() => {
    requiredTestValue(toneRow()).click()
  })
  expect(sheet).toBeTypeOf('function')
  const box = document.createElement('div')
  document.body.appendChild(box)
  const sheetRoot = createRoot(box)
  act(() => sheetRoot.render(requiredTestValue(sheet)(() => {})))
  const option = [...box.querySelectorAll<HTMLButtonElement>('button.lrow')].find((b) => b.querySelector<HTMLElement>('.lrow-t')?.textContent === label)
  expect(option).toBeTruthy()
  act(() => {
    requiredTestValue(option).click()
  })
  act(() => sheetRoot.unmount())
  box.remove()
  await mount()
}

describe('Settings — missed-workout nudge', () => {
  it('is off by default, under the reminder, with no tone until it is on', async () => {
    await mount()
    expect(nudgeRow()).toBeTruthy()
    expect(toneRow()).toBeFalsy()
    expect(host.textContent).not.toContain('After 3 missed days in a row')
  })

  it('switches on, keeps the reminder as it was, and offers the three tones', async () => {
    await mount()
    await toggleNudge()
    expect(requiredTestValue(mocks.S).reminder).toMatchObject({ on: true, time: '08:00', nudge: true })
    expect(requiredTestValue(toneRow()).textContent).toContain('Friendly')
    expect(host.textContent).toContain('After 3 missed days in a row it goes quiet until your next workout.')
    await choose('Drill sergeant')
    expect(requiredTestValue(requiredTestValue(mocks.S).reminder).tone).toBe('drill')
    expect(requiredTestValue(toneRow()).textContent).toContain('Drill sergeant')
    await choose('Guilt trip')
    expect(requiredTestValue(requiredTestValue(mocks.S).reminder).tone).toBe('guilt')
    await toggleNudge()
    expect(requiredTestValue(requiredTestValue(mocks.S).reminder).nudge).toBe(false)
    expect(toneRow()).toBeFalsy()
  })

  // VoiceOver finds these switches by name.
  it('names its switch, so it can be found without reading the row around it', async () => {
    await mount()
    expect(requiredTestValue(requiredTestValue(nudgeRow()).querySelector<HTMLElement>('[role=switch]')).getAttribute('aria-label')).toBe(
      'Nudge me when I skip a planned workout',
    )
  })

  it('is not offered while the reminder is off', async () => {
    requiredTestValue(mocks.S).reminder = { on: false, time: '08:00', nudge: true }
    await mount()
    expect(nudgeRow()).toBeFalsy()
  })
})
