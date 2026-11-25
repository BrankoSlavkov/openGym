import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// gm-live (1.4.5): a set that beats a record wears a trophy line the moment it is ticked, with a
// buzz and two notes; the next open set says how close it is. Both have their own switch.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { beep, vibrate } from '../lib/sound.ts'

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
  vi.mocked(beep).mockClear()
  vi.mocked(vibrate).mockClear()
})
afterEach(() => {
  if (root) void act(() => requiredTestValue(root).unmount())
  container?.remove()
  container = null
  root = null
})

function mount(patch = {}) {
  const S = clone(DEF)
  Object.assign(S, { unit: 'kg', workoutView: 'list', sound: true }, patch)
  S.workouts = [
    {
      id: 'old',
      d: '2026-10-01',
      start: new Date('2026-10-01T17:00:00').getTime(),
      name: 'Push',
      entries: [
        {
          id: BENCH,
          target: { mode: 'reps', sets: 2, reps: 8 },
          sets: [
            { w: 80, r: 8, done: true },
            { w: 80, r: 6, done: true },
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
          { w: 80, r: 8, done: true },
          { w: 82.5, r: 8, done: false },
          { w: 70, r: 6, done: false },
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

describe('records on the set in the workout', () => {
  it('a set matching the record wears nothing; the next open set says it would be one', () => {
    mount()
    expect(requiredTestValue(container).querySelectorAll<HTMLElement>('.setrec')).toHaveLength(0)
    const hint = requiredTestValue(container).querySelector<HTMLElement>('.setrec-hint')
    expect(requiredTestValue(hint).textContent).toContain('Heavier than ever')
    expect(requiredTestValue(hint).textContent).toContain('Beats your best e1RM')
  })
  it('ticking a record set shows the trophy with its kinds, buzzes and cheers', () => {
    mount()
    const tick = requiredTestValue(container)
      .querySelectorAll<HTMLElement>('.setrow')[1]
      .querySelector<HTMLInputElement>('[role="checkbox"], input[type="checkbox"], button.ck, .ck')
    act(() => {
      requiredTestValue(tick).click()
    })
    const rec = requiredTestValue(container).querySelector<HTMLElement>('.setrec')
    expect(requiredTestValue(rec).textContent).toContain('Record!')
    expect(requiredTestValue(rec).textContent).toContain('Heaviest yet')
    expect(requiredTestValue(rec).textContent).toContain('Best e1RM')
    expect(requiredTestValue(rec).textContent).toContain('Biggest set')
    expect(vibrate).toHaveBeenCalledWith([40, 60, 40, 60, 120])
    expect(vi.mocked(beep).mock.calls.some((c) => c[1] === 1760)).toBe(true)
    // The hint moved to the next open set: 70 × 6, under the 8 reps done at 80.
    expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.setrec-hint')).textContent).toMatch(/% of your best e1RM/)
  })
  it('the switches hide the trophy and the hint, and keep the sound out', () => {
    mount({ liveRecords: false, recordHints: false })
    const tick = requiredTestValue(container)
      .querySelectorAll<HTMLElement>('.setrow')[1]
      .querySelector<HTMLInputElement>('[role="checkbox"], input[type="checkbox"], button.ck, .ck')
    act(() => {
      requiredTestValue(tick).click()
    })
    expect(requiredTestValue(container).querySelectorAll<HTMLElement>('.setrec, .setrec-hint')).toHaveLength(0)
    expect(vibrate).not.toHaveBeenCalledWith([40, 60, 40, 60, 120])
  })
})
