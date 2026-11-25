import { legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Settings → Plan & schedule → How you train: the control's selection is DERIVED from the live queue (never stored),
// Fixed Week clears the pass after confirming and keeps the rotation, and Rotation
// either starts a pass from the saved sequence or sends you to Plan.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null, nav: null as null | import('vite-plus/test').Mock<((...args: unknown[]) => unknown)> ,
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
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => mocks.nav }))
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
  menuSheet: vi.fn(),
}))

import { confirmSheet } from '../sheets.tsx'
import { todayISO } from '../lib/format.ts'

const routines = [
  { id: 'a', name: 'A', emoji: legacyMissingEmoji, ex: [] },
  { id: 'b', name: 'B', emoji: legacyMissingEmoji, ex: [] },
]
const baseS = (over: Partial<import('../lib/domain-types.ts').AppState>): import('../lib/domain-types.ts').AppState => ({
  unit: 'kg',
  lang: 'en',
  weekStart: 1,
  theme: 'dark',
  accent: 'lime',
  restSec: 90,
  workoutView: 'cards',
  wc: {},
  reminder: { on: false, time: '08:00', tz: null },
  effort: null,
  routines,
  week: {},
  dayPlan: {},
  workouts: [],
  bodyweight: [],
  exWeights: {},
  customEx: [],
  equipProfiles: [],
  activeEquipId: null,
  gymCards: [],
  favEx: [],
  exNotes: {},
  barWeights: {},
  queue: null,
  rotation: null,
  scheduleMode: null,
  active: null,
  ...over,
})

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  mocks.nav = vi.fn()
  vi.mocked(confirmSheet).mockClear()
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const mount = (over: Partial<import('../lib/domain-types.ts').AppState> = {}) => {
  mocks.S = baseS(over)
  void act(() => root.render(<Settings page="plan" />))
}
// the two-option Segmented rendered by the How you train row
const seg = () => [...host.querySelectorAll<HTMLButtonElement>('button')].filter((b) => ['Fixed Week', 'Rotation'].includes(b.textContent))
const pick = (label: string) =>
  act(() =>
    requiredTestValue(seg()
      .find((b) => b.textContent === label))
      .dispatchEvent(new MouseEvent('click', { bubbles: true })),
  )
const selected = () => seg().find((b) => b.className.includes('on'))?.textContent
const buildRow = () =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes('Build your loop in Plan'))

describe('Settings — How you train (Plan & schedule)', () => {
  it('selects Fixed Week without a usable queue, Rotation with one this app manages', () => {
    mount()
    expect(selected()).toBe('Fixed Week')
    mount({
      queue: { ids: ['a', 'b'], since: Date.now(), startsOn: todayISO(), label: 'Rotation', rotationId: 'r1' },
      rotation: { id: 'r1', sequence: ['a', 'b'], label: 'Rotation' },
    })
    expect(selected()).toBe('Rotation')
  })

  it('a malformed queue selects Fixed Week, never Rotation', () => {
    mount({ queue: { label: '', startsOn: '', ids: ['gone'], since: Date.now() } })
    expect(selected()).toBe('Fixed Week')
  })

  it('Rotation stays selected on S.scheduleMode alone, with no live queue at all', () => {
    mount({ scheduleMode: 'rotation' })
    expect(selected()).toBe('Rotation')
  })

  it('a planner-written queue makes How you train read-only text, not a control to flip', () => {
    // No rotationId, and no S.rotation to match it against — this app does not own the queue.
    mount({ queue: { ids: ['a', 'b'], since: Date.now(), startsOn: todayISO(), label: 'US W1' } })
    expect(seg()).toEqual([])
    expect(host.textContent).toContain('Externally managed')
  })

  it('Fixed Week asks first, then drops the pass, sweeps its future pins, and keeps the sequence', () => {
    mount({
      queue: { ids: ['a', 'b'], since: Date.now(), startsOn: todayISO(), label: 'Rotation', rotationId: 'r1' },
      rotation: { id: 'r1', sequence: ['a', 'b'], label: 'Rotation' },
      week: { 1: ['a'] },
      // a pin dated today names a session the dropped pass no longer has to give — left as a
      // plain override, history.ts would otherwise read it as a routine choice nobody made
      dayPlan: { [todayISO()]: 'a', '2020-01-01': 'b' },
    })
    void pick('Fixed Week')
    expect(requiredTestValue(mocks.S).queue).not.toBe(null) // nothing happens before the confirmation
    expect(vi.mocked(confirmSheet).mock.calls[0][0]).toMatchObject({
      title: 'Back to a fixed week?',
      confirmText: 'Use Fixed Week',
    }) // Plan's words
    void act(() => requiredTestValue(vi.mocked(confirmSheet).mock.calls[0][0].onConfirm)())
    expect(requiredTestValue(mocks.S).queue).toBe(null)
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('week')
    expect(requiredTestValue(requiredTestValue(mocks.S).rotation).sequence).toEqual(['a', 'b'])
    expect(requiredTestValue(mocks.S).week).toEqual({ 1: ['a'] })
    expect(requiredTestValue(mocks.S).dayPlan).toEqual({ '2020-01-01': 'b' }) // today's pin swept; the past one is not this pass's business
  })

  it('Fixed Week with nothing running switches at once, as on Plan', () => {
    mount({ scheduleMode: 'rotation' })
    void pick('Fixed Week')
    expect(confirmSheet).not.toHaveBeenCalled()
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('week')
  })

  it('Rotation starts a fresh pass from the saved sequence', () => {
    mount({ rotation: { id: 'r1', sequence: ['a', 'b'], label: 'My split' } })
    void pick('Rotation')
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).ids).toEqual(['a', 'b'])
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).rotationId).toBe('r1')
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).startsOn).toBe(todayISO())
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('rotation')
    expect(mocks.nav).not.toHaveBeenCalled()
  })

  it('Rotation with nothing saved stays selected and stays here, with a row that leads to Plan', () => {
    mount()
    expect(buildRow()).toBeUndefined()
    void pick('Rotation')
    expect(requiredTestValue(mocks.S).queue).toBe(null)
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('rotation')
    expect(mocks.nav).not.toHaveBeenCalled()
    void act(() => root.render(<Settings page="plan" key="again" />))
    void act(() => requiredTestValue(buildRow()).click())
    expect(mocks.nav).toHaveBeenCalledWith('/plan')
  })

  it('a malformed queue is not started over; the row leads to Plan, which does the recovery', () => {
    mount({ queue: { label: '', startsOn: '', ids: ['gone'], since: Date.now() }, rotation: { id: 'r1', sequence: ['a'], label: 'x' } })
    void pick('Rotation')
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).ids).toEqual(['gone']) // untouched: Plan does the recovery
    expect(mocks.nav).not.toHaveBeenCalled()
    void act(() => root.render(<Settings page="plan" key="again" />))
    expect(buildRow()).toBeTruthy()
  })

  it('no row to Plan while a loop is running', () => {
    mount({
      queue: { startsOn: '', label: '', ids: ['a', 'b'], since: Date.now(), rotationId: 'r1' },
      rotation: { id: 'r1', sequence: ['a', 'b'], label: 'x' },
    })
    expect(buildRow()).toBeUndefined()
  })
})
