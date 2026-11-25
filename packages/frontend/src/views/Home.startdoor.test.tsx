import { legacyProfileFixture, legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The Start button in the tab bar (components/TabBar.jsx) and Home's today row both go straight
// into today's planned session the moment there is one, and only fall through to the Start
// screen when nothing is planned. So on any day with a routine, a freestyle session and the
// "Other routines" list are unreachable — the only other way in, "Choose a different workout"
// on the weigh-in sheet, does not exist with the weigh-in switched off. Home carries that door.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, type Root } from 'react-dom/client'
import { useStore } from '../store/useStore.ts'
import { startFlow } from '../sheets.tsx'
import { startPickerSheet } from '../components/StartSheets.tsx'
import Home from './Home.tsx'

const nav = vi.fn()
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => nav }))
vi.mock('../sheets.tsx', () => ({
  starterPlanSheet: vi.fn(),
  bwSheet: vi.fn(),
  goalSheet: vi.fn(),
  dayOverrideSheet: vi.fn(),
  calendarSheet: vi.fn(),
  startFlow: vi.fn(),
  bwDeltaColor: () => '',
  weighInsSheet: vi.fn(),
}))

vi.mock('../components/StartSheets.tsx', () => ({ startPickerSheet: vi.fn(), startOrPreview: vi.fn() }))

const routines = [{ id: 'r1', name: 'Push', emoji: legacyMissingEmoji, ex: [{ id: '0025' }] }]

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  nav.mockClear()
  vi.mocked(startFlow).mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

// Every weekday points at a routine and the weigh-in is off: today is always planned, and the
// weigh-in sheet's own way through to the Start screen never opens.
const setS = (over = {}) =>
  useStore.setState((s) => ({
    S: legacyProfileFixture({
      ...requiredTestValue(s.S),
      routines,
      dayPlan: {},
      workouts: [],
      active: null,
      weighIn: false,
      week: { 0: ['r1'], 1: ['r1'], 2: ['r1'], 3: ['r1'], 4: ['r1'], 5: ['r1'], 6: ['r1'] },
      ...over,
    }),
    user: null,
  }))
const mount = () => act(() => root.render(<Home />))
const door = () =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.includes('Choose a different workout'))

describe('Home — the way to the Start screen when a plan already owns today', () => {
  it('offers the door on a planned day, where the Start button would start the plan', () => {
    setS()
    void mount()
    expect(door()).toBeTruthy()
  })

  it('opens the start picker (#930) without starting anything', () => {
    setS()
    void mount()
    act(() => {
      requiredTestValue(door()).dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(startPickerSheet).toHaveBeenCalled()
    expect(startFlow).not.toHaveBeenCalled()
  })

  it('is still there on a rest day, where freestyle is the only thing left to start', () => {
    setS({ week: {} })
    void mount()
    expect(door()).toBeTruthy()
  })

  it('goes away once a session is running — that screen resumes it, it does not choose', () => {
    setS({ active: { id: 'a', name: 'Push', start: Date.now(), cur: 0, entries: [] } })
    void mount()
    expect(door()).toBeFalsy()
  })

  it('reads an open editor on a saved workout as an edit, not as a session in progress', () => {
    setS({ active: { id: 'w', name: 'Push', start: 1000, cur: 0, entries: [], editingWorkoutId: 'w' } })
    void mount()
    const row = host.querySelector<HTMLElement>('.today-row')
    expect(requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.ttl')).textContent).toBe('Push')
    expect(requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.tag')).textContent).toBe('Edit')
    act(() => {
      requiredTestValue(row).dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(nav).toHaveBeenCalledWith('/workout')
  })

  it('still reads a running session as in progress', () => {
    setS({ active: { id: 'a', name: 'Push', start: Date.now(), cur: 0, entries: [] } })
    void mount()
    const row = host.querySelector<HTMLElement>('.today-row')
    expect(requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.ttl')).textContent).toBe('Push (in progress)')
    expect(requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.tag')).textContent).toBe('Resume')
  })
})
