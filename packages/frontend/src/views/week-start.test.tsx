import { legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The setting is only worth anything if the screens actually follow it: the toggle has to
// write the field, and the Plan list has to draw the week in that order.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
import Plan from './Plan.tsx'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null ,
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
  const snap = () => ({ toast: vi.fn(), openSheet: vi.fn() })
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
  starterPlanSheet: vi.fn(),
  confirmSheet: vi.fn(),
  equipmentProfileSheet: vi.fn(),
  dayAssignSheet: vi.fn(),
  dayAddRoutineSheet: vi.fn(),
  planToolsSheet: vi.fn(),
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
    week: {},
    dayPlan: {},
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const segButton = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === label)

describe('Settings — week starts on', () => {
  const mount = () => act(() => root.render(<Settings page="plan" />))

  it('offers Monday and Sunday and writes the getDay() index', () => {
    void mount()
    expect(requiredTestValue(segButton('Monday')).getAttribute('aria-pressed')).toBe('true')
    act(() => {
      requiredTestValue(segButton('Sunday')).click()
    })
    expect(requiredTestValue(mocks.S).weekStart).toBe(0)
    void mount()
    expect(requiredTestValue(segButton('Sunday')).getAttribute('aria-pressed')).toBe('true')
    act(() => {
      requiredTestValue(segButton('Monday')).click()
    })
    expect(requiredTestValue(mocks.S).weekStart).toBe(1)
  })

  it('shows a profile written before the setting existed as Monday', () => {
    delete requiredTestValue(mocks.S).weekStart
    void mount()
    expect(requiredTestValue(segButton('Monday')).getAttribute('aria-pressed')).toBe('true')
    expect(requiredTestValue(segButton('Sunday')).getAttribute('aria-pressed')).toBe('false')
  })
})

describe('Plan — the week schedule follows the setting', () => {
  const mount = () => act(() => root.render(<Plan />))
  const planDays = () => [...host.querySelectorAll<HTMLElement>('.plan-day')].map((e) => e.getAttribute('aria-label'))

  it('runs Monday to Sunday by default', () => {
    void mount()
    expect(planDays()).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
  })

  it('runs Sunday to Saturday for a Sunday profile', () => {
    requiredTestValue(mocks.S).weekStart = 0
    void mount()
    expect(planDays()).toEqual(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'])
  })

  it('keeps a routine attached to its day, not to its position in the list', () => {
    requiredTestValue(mocks.S).routines = [{ id: 'r1', name: 'Push', emoji: legacyMissingEmoji, ex: [] }]
    requiredTestValue(mocks.S).week = { 0: 'r1' } // Sunday
    requiredTestValue(mocks.S).weekStart = 0
    void mount()
    const rows = [...host.querySelectorAll<HTMLElement>('.plan-day')]
    expect(rows[0].getAttribute('aria-label')).toBe('Sunday')
    expect(requiredTestValue(rows[0].querySelector<HTMLElement>('.tt')).textContent).toBe('Push')
    expect(rows[1].textContent).not.toContain('Push')
  })
})

describe('Plan — a combined day (combine routines)', () => {
  const mount = () => act(() => root.render(<Plan />))
  const day = (name: string) => [...host.querySelectorAll<HTMLElement>('.plan-day')].find((el) => el.getAttribute('aria-label') === name)

  beforeEach(() => {
    requiredTestValue(mocks.S).routines = [
      { id: 'r1', name: 'Push', emoji: legacyMissingEmoji, ex: [{ id: 'a' }, { id: 'b' }] },
      { id: 'r2', name: 'Core', emoji: legacyMissingEmoji, ex: [{ id: 'c' }] },
    ]
  })

  it('reads as one session with both names and the routine count', () => {
    requiredTestValue(mocks.S).week = { 1: ['r1', 'r2'] }
    void mount()
    const mon = day('Monday')
    expect(requiredTestValue(requiredTestValue(mon).querySelector<HTMLElement>('.tt')).textContent).toBe('Push + Core')
    expect(requiredTestValue(requiredTestValue(mon).querySelector<HTMLElement>('.ss')).textContent).toBe('2 routines')
  })

  it('an empty day is a rest day, one tappable row', () => {
    requiredTestValue(mocks.S).week = {}
    void mount()
    const tue = day('Tuesday')
    expect(requiredTestValue(requiredTestValue(tue).querySelector<HTMLElement>('.tt')).textContent).toBe('Rest day')
    expect(requiredTestValue(tue).getAttribute('role')).toBe('button')
    expect(requiredTestValue(tue).querySelectorAll<HTMLButtonElement>('button').length).toBe(0)
  })
})
