import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The volume so far, at the end of the workout header's progress bar (#774): every layout shares the
// header, so all four show it. It is there from the start whenever there is something to weigh,
// so the line does not change shape on the first tick; a session of bodyweight work has none.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'

vi.mock('../lib/sound.ts', () => ({
  beep: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
  restOver: vi.fn(),
}))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const clone = (value: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(value))

const BENCH = '0025' // barbell bench press
const PUSHUP = '0662' // push-up, body weight
const warm = (w: number, r: number, done: boolean) => ({ w, r, done, phase: 'warmup', warmup: true })
const work = (w: number, r: number, done: boolean) => ({ w, r, done })
const entry = (id: string, sets: import('../lib/domain-types.ts').SetRow[]) => ({ id, target: { sets: sets.length, reps: 5, mode: 'reps' }, sets })

let root: import('react-dom/client').Root | null, container: HTMLElementTagNameMap['div'] | null
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null })
})
afterEach(() => {
  if (root) void act(() => requiredTestValue(root).unmount())
  if (container) requiredTestValue(container).remove()
  container = null
  root = null
})

function mount(entries: import('../lib/domain-types.ts').ActiveEntry[], patch = {}) {
  const S = clone(DEF)
  S.unit = 'kg'
  Object.assign(S, patch)
  S.active = {
    id: 'vol-test',
    d: '2026-10-23',
    start: Date.now(),
    routineId: null,
    name: 'Push',
    bw: null,
    cur: 0,
    entries,
    workoutView: S.workoutView,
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
const shown = () => requiredTestValue(container).querySelector<HTMLElement>('.whdr [data-session-volume]')?.textContent ?? null

describe('session volume in the workout header', () => {
  for (const view of ['cards', 'list', 'compact', 'focus']) {
    it(`shows the work done so far in ${view}`, () => {
      mount([entry(BENCH, [warm(40, 5, true), work(60, 5, true), work(60, 5, false)])], { workoutView: view })
      expect(shown()).toBe('300 kg')
    })
  }

  it('is there before the first set, and follows each tick', () => {
    mount([entry(BENCH, [work(60, 5, false), work(60, 5, false)])])
    expect(shown()).toBe('0 kg')
    act(() =>
      useStore.getState().update((s) => {
        requiredTestValue(requiredTestValue(s.active).entries[0].sets)[0].done = true
      }),
    )
    expect(shown()).toBe('300 kg')
  })

  it('counts warm-ups when the profile does (#719)', () => {
    mount([entry(BENCH, [warm(40, 5, true), work(60, 5, true)])], { volumeWarmups: true })
    expect(shown()).toBe('500 kg')
  })

  it('reads in the profile unit', () => {
    mount([entry(BENCH, [work(135, 5, true)])], { unit: 'lb' })
    expect(shown()).toBe('675 lb')
  })

  it('stays out of a session with nothing to weigh', () => {
    mount([entry(PUSHUP, [work(0, 10, true)])])
    expect(shown()).toBeNull()
  })
})
