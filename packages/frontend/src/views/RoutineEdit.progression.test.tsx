import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Issue #294: "Progression" (with its "No automatic progression" choice) and the switch below it
// read like two settings for the same thing. They are not, and the screen now says how.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import RoutineEdit from './RoutineEdit.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { POLICY_DESC } from '../lib/progression.ts'

vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))
vi.mock('../sheets.tsx', () => ({
  glyphPicker: vi.fn(),
  exercisePicker: vi.fn(),
  exConfigSheet: vi.fn(),
  confirmSheet: vi.fn(),
}))
vi.mock('../components/Media.tsx', () => ({ Thumb: () => null }))
vi.mock('../components/BodyMap.tsx', () => ({ default: () => null }))

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const clone = (value: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(value))

let root: import('react-dom/client').Root | null
let container: HTMLElementTagNameMap['div'] | null

function renderRoutine(routine: { prog?: string; excludeFromProgression?: boolean }) {
  const S = clone(DEF)
  S.routines = [{ id: 'r1', name: 'Push', emoji: 'dumbbell', ex: [], ...routine }]
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  void act(() =>
    requiredTestValue(root).render(
      <TestRouter initialEntries={['/plan/r/r1']}>
        <RoutineEdit />
      </TestRouter>,
    ),
  )
}

const rowTitled = (title: string) =>
  [...requiredTestValue(container).querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title)
const note = () => requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.sect-b + .small.dim')).textContent

beforeEach(() => {
  localStorage.clear()
})
afterEach(() => {
  if (root) void act(() => requiredTestValue(root).unmount())
  if (container) requiredTestValue(container).remove()

  container = null

  root = null
})

describe('routine progression wording (#294)', () => {
  it('names the switch for what it is: a deload routine, whose workouts do not count', () => {
    renderRoutine({})
    expect(rowTitled('Exclude from automatic progression')).toBeUndefined()
    const row = rowTitled('Deload routine')
    expect(row).toBeTruthy()
    expect(requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.lrow-s')).textContent).toBe(
      'Its workouts do not count toward progression. They still show in history and statistics.',
    )
  })

  it('says under the section what the chosen progression does, "no automatic progression" included', () => {
    renderRoutine({ prog: 'off' })
    expect(note()).toBe(POLICY_DESC.off + ' Applies to every exercise in this routine that does not set its own rule.')
    void act(() => requiredTestValue(root).unmount())
    requiredTestValue(container).remove()
    renderRoutine({})
    expect(note().startsWith(POLICY_DESC.linear)).toBe(true)
  })

  it('once it is a deload routine, says the progression choice does not apply to it', () => {
    renderRoutine({ excludeFromProgression: true })
    expect(note()).toBe(
      'A deload routine opens at the numbers set here, so the progression above does not apply to it. The next regular target continues from the last included workout.',
    )
  })

  it('the switch still writes the same routine flag the session builder reads', () => {
    renderRoutine({})
    void act(() => requiredTestValue(requiredTestValue(rowTitled('Deload routine')).querySelector<HTMLElement>('[role="switch"]')).click())
    expect(useStore.getState().S.routines[0].excludeFromProgression).toBe(true)
    void act(() => requiredTestValue(requiredTestValue(rowTitled('Deload routine')).querySelector<HTMLElement>('[role="switch"]')).click())
    expect(useStore.getState().S.routines[0].excludeFromProgression).toBeUndefined()
  })
})
