import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// #976: Pause from the header's ⋯, against the real store and timers: the clock stands, a running
// rest holds, the screen says so with Resume, and a set ticked while paused carries on.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'

vi.mock('../lib/sound.ts', () => ({
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
}))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const clone = (v: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(v))
let root: import('react-dom/client').Root, container: HTMLElementTagNameMap['div'], sheetRoot: import('react-dom/client').Root | null, sheetContainer: HTMLElementTagNameMap['div'] | null

function mount() {
  const S = clone(DEF)
  S.weighIn = false
  S.active = {
    id: 's',
    d: '2026-11-03',
    start: Date.now() - 600_000,
    routineIds: [],
    name: 'Push',
    bw: null,
    cur: 0,
    workoutView: 'list',
    entries: [
      {
        id: '0025',
        target: { sets: 2, reps: 5, weight: 60 },
        sets: [
          { w: 60, r: 5, done: false },
          { w: 60, r: 5, done: false },
        ],
      },
    ],
  }
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  void act(() =>
    root.render(
      <TestRouter>
        <Workout />
      </TestRouter>,
    ),
  )
}
function renderTopSheet() {
  if (sheetRoot) void act(() => requiredTestValue(sheetRoot).unmount())
  if (sheetContainer) sheetContainer.remove()
  const sheet = useUI.getState().sheets.at(-1)
  sheetContainer = document.createElement('div')
  document.body.appendChild(sheetContainer)
  sheetRoot = createRoot(sheetContainer)
  void act(() => requiredTestValue(sheetRoot).render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return sheetContainer
}
const menuItem = (label: string|undefined) => {
  void act(() => requiredTestValue(container.querySelector<HTMLButtonElement>('button[aria-label="Workout options"]')).click())
  return [...renderTopSheet().querySelectorAll<HTMLElement>('.menu-item')].find(
    (it) => it.querySelector<HTMLElement>('.tt')?.textContent === label,
  )
}
const A = () => useStore.getState().S.active

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null })
})
afterEach(() => {
  if (sheetRoot) void act(() => requiredTestValue(sheetRoot).unmount())
  if (sheetContainer) sheetContainer.remove()
  void act(() => root.unmount())
  container.remove()
  useUI.getState().stopRest()
  vi.clearAllTimers()
  vi.useRealTimers()
  sheetRoot = null
  sheetContainer = null
})

describe('pausing a workout (#976)', () => {
  it('holds the clock and the rest, says so, and Resume carries on', () => {
    mount()
    act(() => useUI.getState().startRest(90, 0))
    const item = menuItem('Pause workout')
    expect(item).toBeTruthy()
    void act(() => requiredTestValue(item).click())
    expect(requiredTestValue(A()).pausedAt).toBeGreaterThan(0)
    expect(requiredTestValue(useUI.getState().timer).paused).toBe(true)
    expect(container.querySelector<HTMLElement>('.wpause')?.textContent).toContain('Workout paused')
    const clock = requiredTestValue(container.querySelector<HTMLElement>('.whdr-mid .sub')).textContent
    void act(() => vi.advanceTimersByTime(5 * 60_000))
    expect(requiredTestValue(container.querySelector<HTMLElement>('.whdr-mid .sub')).textContent).toBe(clock)
    const start = requiredTestValue(A()).start
    void act(() => requiredTestValue([...container.querySelectorAll<HTMLButtonElement>('.wpause button')].find((b) => b.textContent === 'Resume')).click())
    expect(requiredTestValue(A()).pausedAt).toBeUndefined()
    expect(requiredTestValue(A()).start).toBe(requiredTestValue(start) + 5 * 60_000)
    expect(requiredTestValue(useUI.getState().timer).paused).toBeFalsy()
    expect(container.querySelector<HTMLElement>('.wpause')).toBeNull()
  })

  it('a set ticked while paused resumes the workout', () => {
    mount()
    const item = menuItem('Pause workout')
    void act(() => requiredTestValue(item).click())
    expect(requiredTestValue(A()).pausedAt).toBeGreaterThan(0)
    void act(() => requiredTestValue(container.querySelector<HTMLButtonElement>('button.chk[aria-label^="Set 1 done"]')).click())
    expect(requiredTestValue(requiredTestValue(A()).entries[0].sets)[0].done).toBe(true)
    expect(requiredTestValue(A()).pausedAt).toBeUndefined()
  })
})
