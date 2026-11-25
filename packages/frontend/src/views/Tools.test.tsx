import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// gm-tools (1.4.5): Stats → More → Tools, filled in from the log.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Tools from './Tools.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { estimate1RM } from '../lib/onerm.ts'
import { dots } from '../lib/calculators.ts'

vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))
globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const clone = (value: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(value))

let root: import('react-dom/client').Root | null, container: HTMLElementTagNameMap['div'] | null
afterEach(() => {
  if (root) void act(() => requiredTestValue(root).unmount())
  container?.remove()
  container = null
  root = null
})

function mount(patch = {}) {
  const S = clone(DEF)
  Object.assign(S, { unit: 'kg', sex: 'male' }, patch)
  const wo = (d: string, id: string, w: number, r: number) => ({
    id: d + id,
    d,
    start: new Date(d + 'T17:00:00').getTime(),
    entries: [{ id, target: { mode: 'reps', sets: 1, reps: r }, sets: [{ w, r, done: true }] }],
  })
  S.workouts = [
    wo('2026-10-01', '0043', 140, 5),
    wo('2026-10-02', '0025', 100, 5),
    wo('2026-10-03', '0032', 180, 5),
    wo('2026-10-04', '0025', 100, 3),
  ]
  S.bodyweight = [{ d: '2026-10-04', w: 90 }]
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  void act(() =>
    requiredTestValue(root).render(
      <TestRouter>
        <Tools />
      </TestRouter>,
    ),
  )
}

describe('Tools page', () => {
  it('fills the % table from the most logged lift and the scores from the big three', () => {
    mount()
    const pct = requiredTestValue(container).querySelector<HTMLElement>('[aria-labelledby="tools-pct"]')
    expect(requiredTestValue(requiredTestValue(pct).querySelector<HTMLElement>('.chip.on')).textContent.toLowerCase()).toContain('bench')
    const first = requiredTestValue(pct).querySelector<HTMLElement>('tbody tr')
    // 100 × 5 Epley is 116.7, which a 2.5 kg grid loads as 115.
    expect(estimate1RM(100, 5)).toBe(116.7)
    expect(requiredTestValue(first).textContent).toContain('115')
    const total = Math.round((requiredTestValue(estimate1RM(140, 5)) + requiredTestValue(estimate1RM(100, 5)) + requiredTestValue(estimate1RM(180, 5))) * 2) / 2
    const tiles = [...requiredTestValue(container).querySelectorAll<HTMLElement>('[aria-labelledby="tools-scores"] .tile')]
    expect(tiles[0].textContent).toContain(String(Math.round(requiredTestValue(dots(total, 90)) * 10) / 10))
  })
  it('asks for a height before the body numbers, and uses one when stored', () => {
    mount()
    expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('[aria-labelledby="tools-body"]')).textContent).toContain('Add your height once')
    void act(() => requiredTestValue(root).unmount())
    requiredTestValue(container).remove()

    mount({ heightCm: 180 })
    const body = requiredTestValue(container).querySelector<HTMLElement>('[aria-labelledby="tools-body"]')
    expect(requiredTestValue(requiredTestValue(body).querySelector<HTMLElement>('.tile')).textContent).toContain('27.8')
  })
  it('works out a pace', () => {
    mount()
    expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('[aria-labelledby="tools-pace"] .tools-big')).textContent).toBe('5:00 /km')
  })
})
