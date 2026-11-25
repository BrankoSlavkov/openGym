import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// A likely typo asks at the tick (lib/typo-check.js): 300 typed where the best is 30 is not
// logged until you say so, and Fix it leaves the set unticked to correct.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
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
const entry = (sets: import('../lib/domain-types.ts').SetRow[]) => ({ id: BENCH, target: { sets: sets.length, reps: 8, mode: 'reps' }, sets })
const past = (sets: { w: number; r: number; done: boolean }[]) => ({ id: 'w1', d: '2026-10-01', start: 1, entries: [{ id: BENCH, sets }] })

let roots: [Root, HTMLDivElement][] = []
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null })
})
afterEach(() => {
  for (const [root, el] of roots) {
    void act(() => root.unmount())
    el.remove()
  }
  roots = []
})
function render(node: React.ReactNode) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const root = createRoot(el)
  act(() => root.render(node))
  roots.push([root, el])
  return el
}
function mount(sets: { w: number; r: number; done: boolean }[], workouts: { id: string; d: string; start: number; entries: { id: string; sets: { w: number; r: number; done: boolean }[] }[] }[]) {
  const S = clone(DEF)
  S.unit = 'kg'
  S.workoutView = 'list'
  S.workouts = workouts
  S.active = {
    id: 'typo-test',
    d: '2026-10-09',
    start: Date.now(),
    routineId: null,
    name: 'Typo',
    bw: null,
    cur: 0,
    entries: [entry(sets)],
    workoutView: 'list',
  }
  useStore.setState({ S, user: null })
  return render(
    <TestRouter>
      <Workout />
    </TestRouter>,
  )
}
const tick = (el: HTMLDivElement, n = 1) => act(() => requiredTestValue(el.querySelector<HTMLElement>(`[aria-label^="Set ${n} done"]`)).click())
const setAt = (i: number) => requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[i]
const sheet = () =>
  render(
    requiredTestValue(useUI
      .getState()
      .sheets.at(-1))
      .render(() => {}),
  )
const button = (el: HTMLDivElement, text: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === text)

describe('typo check at the tick', () => {
  it('asks before logging a weight over twice the best, and Fix it leaves it unticked', () => {
    const el = mount([{ w: 300, r: 8, done: false }], [past([{ w: 30, r: 8, done: true }])])
    void tick(el)
    expect(setAt(0).done).toBe(false)
    const dialog = sheet()
    expect(dialog.textContent).toContain('Weight: 300 kg is more than twice your heaviest, 30 kg.')
    void act(() => requiredTestValue(button(dialog, 'Fix it')).click())
    expect(setAt(0).done).toBe(false)
  })

  it('Log as typed ticks it as typed', () => {
    const el = mount([{ w: 30, r: 1, done: false }], [past([{ w: 30, r: 10, done: true }])])
    void tick(el)
    const dialog = sheet()
    expect(dialog.textContent).toContain('Reps: 1 is under a third of last time’s 10.')
    void act(() => requiredTestValue(button(dialog, 'Log as typed')).click())
    expect(setAt(0)).toMatchObject({ w: 30, r: 1, done: true })
  })

  it('ticks a normal set, a first time and an untick without asking', () => {
    // Two sets, so ticking one does not finish the workout and open its own sheet.
    const open = (w: number) => [
      { w, r: 8, done: false },
      { w, r: 8, done: false },
    ]
    let el = mount(open(32.5), [past([{ w: 30, r: 8, done: true }])])
    void tick(el)
    expect(setAt(0).done).toBe(true)
    void tick(el)
    expect(setAt(0).done).toBe(false)
    el = mount(open(300), [])
    void tick(el)
    expect(setAt(0).done).toBe(true)
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})
