import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Discord, dark._.ninja: a drop set ticked done greyed its main row, but its drops (and a
// rest-pause set's bursts) stayed bright as if still to do. They carry the row's done state now.
import appCss from 'virtual:opengym-selector-css'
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
const SQUAT = '0043'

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

function mount(sets: import('../lib/domain-types.ts').SetRow[]) {
  const S = clone(DEF)
  S.workoutView = 'list'
  S.active = {
    id: 'drop-done',
    d: '2026-11-04',
    start: Date.now(),
    routineId: null,
    name: 'Drops',
    bw: null,
    cur: 0,
    entries: [{ id: SQUAT, target: { sets: sets.length, reps: 8 }, sets }],
    workoutView: 'list',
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

describe('drops and bursts of a done set', () => {
  it('are marked done with their set, and stay open while it is open', () => {
    mount([
      {
        w: 100,
        r: 8,
        done: true,
        type: 'dropset',
        drops: [
          { w: 80, r: 8 },
          { w: 60, r: 8 },
        ],
      },
      { w: 100, r: 8, done: false, type: 'dropset', drops: [{ w: 80, r: 8 }] },
      { w: 100, r: 8, done: true, type: 'restpause', clusters: [{ r: 3, restSec: 15 }] },
    ])
    const subs = [...requiredTestValue(container).querySelectorAll<HTMLElement>('.subrow')]
    expect(subs.map((el) => el.classList.contains('done'))).toEqual([true, true, false, true])
  })

  it('the stylesheet greys them like the row', () => {
    const css = appCss
    expect(css).toMatch(/\.subrow\.done>\*\{opacity:\.6\}/)
  })
})
