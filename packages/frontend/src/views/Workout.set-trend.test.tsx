import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// #907 in a running workout: a finished set wears a small arrow against the same set last time,
// said in words on its number button; a set not done yet and a warm-up wear none.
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
const BENCH = '0025'

let root: import('react-dom/client').Root | null, container: HTMLElementTagNameMap['div'] | null
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null })
})
afterEach(() => {
  if (root) void act(() => requiredTestValue(root).unmount())
  container?.remove()
  container = null
  root = null
})

function mount(patch = {}) {
  const S = clone(DEF)
  Object.assign(S, { unit: 'kg', workoutView: 'list' }, patch)
  S.workouts = [
    {
      id: 'old',
      d: '2026-10-01',
      start: new Date('2026-10-01T17:00:00').getTime(),
      name: 'Push',
      entries: [
        {
          id: BENCH,
          target: { mode: 'reps', sets: 3, reps: 8 },
          sets: [
            { w: 77.5, r: 8, done: true },
            { w: 80, r: 8, done: true },
            { w: 80, r: 8, done: true },
          ],
        },
      ],
    },
  ]
  S.active = {
    id: 'a',
    d: '2026-10-09',
    start: Date.now(),
    routineId: null,
    name: 'Push',
    bw: null,
    cur: 0,
    workoutView: 'list',
    entries: [
      {
        id: BENCH,
        target: { mode: 'reps', sets: 3, reps: 8 },
        sets: [
          { w: 40, r: 5, done: true, phase: 'warmup' },
          { w: 80, r: 8, done: true },
          { w: 80, r: 6, done: true },
          { w: 80, r: 8, done: false },
        ],
      },
    ],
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

describe('set vs last time in the workout (#907)', () => {
  it('marks the finished work sets only, with a spoken label', () => {
    mount()
    const nums = [...requiredTestValue(container).querySelectorAll<HTMLElement>('.setrow .n')]
    expect(nums.map((n) => n.querySelector<HTMLElement>('.settrend')?.textContent || '')).toEqual(['', '↑', '↓', ''])
    expect(nums[1].getAttribute('aria-label')).toBe('Set 1, 2.5 kg more than last time, Barbell Bench Press')
    expect(nums[2].getAttribute('aria-label')).toBe('Set 2, 2 reps fewer than last time, Barbell Bench Press')
  })
  it('the switch in Settings hides them', () => {
    mount({ setTrend: false })
    expect(requiredTestValue(container).querySelectorAll<HTMLElement>('.settrend')).toHaveLength(0)
  })
})
