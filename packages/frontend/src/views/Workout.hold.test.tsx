import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The end of a hold, against the real store and work timer: it sounds once. The chime and its
// buzz pattern belong to the timer (store/useUI.js); the set it ticks adds neither its own beep,
// which clipped the chime's first note, nor its short buzz, which cut the pattern off.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { beep, chime, vibrate, alertBuzz } from '../lib/sound.ts'

vi.mock('../lib/sound.ts', () => ({
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
}))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const clone = (value: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(value))
const plank = () => ({
  id: '1001',
  target: { mode: 'time', sets: 2, sec: 10 },
  sets: [
    { sec: 10, w: 0, done: false },
    { sec: 10, w: 0, done: false },
  ],
})

let root: import('react-dom/client').Root | null
let container: HTMLElementTagNameMap['div'] | null

function renderWorkout(entries: { id: string; target: { mode: string; sets: number; sec: number }; sets: { sec: number; w: number; done: boolean }[] }[]) {
  const S = clone(DEF)
  S.sound = true
  S.active = {
    id: 'hold-test',
    d: '2026-09-23',
    start: Date.now(),
    routineId: null,
    name: 'Hold',
    bw: null,
    cur: 0,
    entries,
  }
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  void act(() =>
    requiredTestValue(root).render(
      <TestRouter>
        <Workout />
      </TestRouter>,
    ),
  )
}

const startHold = () => {
  const go = requiredTestValue(container).querySelector<HTMLButtonElement>('button[aria-label*=": Start set"]')
  expect(go).toBeTruthy()
  void act(() => requiredTestValue(go).click())
  expect(useUI.getState().work).not.toBeNull()
}
const tickBeeps = () => vi.mocked(beep).mock.calls.filter((call) => call[1] === 1040)
const doneOf = () => requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets).map((s) => s.done)

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  vi.mocked(beep).mockClear()
  vi.mocked(chime).mockClear()
  vi.mocked(vibrate).mockClear()
  vi.mocked(alertBuzz).mockClear()
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null })

  container = null

  root = null
})

afterEach(() => {
  if (root) void act(() => requiredTestValue(root).unmount())
  if (container) requiredTestValue(container).remove()
  useUI.getState().stopRest()
  useUI.getState().stopWork()
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('the end of a hold', () => {
  it('ran out on its own: the chime and its buzz pattern, and no tick beep or short buzz after them', () => {
    renderWorkout([plank()])
    startHold()
    act(() => {
      vi.advanceTimersByTime(11_000)
    })
    expect(doneOf()).toEqual([true, false])
    expect(chime).toHaveBeenCalledOnce()
    expect(tickBeeps()).toEqual([])
    // The end's buzz goes through alertBuzz, which can buzz as an alarm on silent (#375).
    expect(vi.mocked(alertBuzz).mock.calls).toEqual([[[200, 100, 200]]])
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('finished early with Done: the set ticks the way a tap does, beep and buzz', () => {
    renderWorkout([plank()])
    startHold()
    act(() => {
      vi.advanceTimersByTime(4_000)
    })
    act(() => useUI.getState().finishWorkEarly())
    expect(doneOf()).toEqual([true, false])
    expect(chime).not.toHaveBeenCalled()
    expect(tickBeeps()).toHaveLength(1)
    expect(vibrate).toHaveBeenLastCalledWith(30)
  })
})

// Owner's call: a timed per-side set pauses ten seconds to switch sides between its left and
// right hold, and rests in full only once both are held.
describe('a per-side hold', () => {
  const sidePlank = () => ({
    id: '1001',
    target: { mode: 'time', sets: 2, sec: 10, side: true },
    sets: [
      { sec: 10, w: 0, done: false, side: 'L' },
      { sec: 10, w: 0, done: false, side: 'R' },
      { sec: 10, w: 0, done: false, side: 'L' },
      { sec: 10, w: 0, done: false, side: 'R' },
    ],
  })
  const holdRow = (n: number) => {
    const go = requiredTestValue(container).querySelectorAll<HTMLButtonElement>('button[aria-label*=": Start set"]')[n]
    void act(() => go.click())
    act(() => {
      vi.advanceTimersByTime(11_000)
    })
  }

  it('left held: a 10 s "Switch sides" countdown, which ends with the chime and goes', () => {
    renderWorkout([sidePlank()])
    holdRow(0)
    expect(doneOf()).toEqual([true, false, false, false])
    const tm = useUI.getState().timer
    expect(tm).toMatchObject({ kind: 'switch', total: 10 })
    expect(chime).toHaveBeenCalledTimes(1)
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(useUI.getState().timer).toBeNull()
    expect(chime).toHaveBeenCalledTimes(2)
    expect(alertBuzz).toHaveBeenCalledTimes(2)
  })

  it("right held too: the set's full rest, not another switch", () => {
    renderWorkout([sidePlank()])
    holdRow(0)
    holdRow(1)
    expect(doneOf()).toEqual([true, true, false, false])
    const tm = useUI.getState().timer
    expect(requiredTestValue(tm).kind).toBeUndefined()
    expect(requiredTestValue(tm).total).toBe(useStore.getState().S.restSec)
  })

  it('"no timer" between sides: no switch after the left, the full rest after the right (#636)', () => {
    const plank = sidePlank()
    Object.assign(plank.target, { sideRestOff: true })
    renderWorkout([plank])
    holdRow(0)
    expect(doneOf()).toEqual([true, false, false, false])
    expect(useUI.getState().timer).toBeNull()
    holdRow(1)
    expect(requiredTestValue(useUI.getState().timer).total).toBe(useStore.getState().S.restSec)
  })

  it('Left and Right pills carry both words, so they are one width (#322)', () => {
    renderWorkout([sidePlank()])
    const pills = [...requiredTestValue(container).querySelectorAll<HTMLElement>('.sidepill')]
    expect(pills.map((p) => p.textContent)).toEqual(['Left', 'Right', 'Left', 'Right'])
    for (const p of pills) expect([p.dataset.l, p.dataset.r]).toEqual(['Left', 'Right'])
  })
})
