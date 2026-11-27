/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Issue #294: "Progression" (with its "No automatic progression" choice) and the switch below it
// read like two settings for the same thing. They are not, and the screen now says how.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { POLICY_DESC } from '../lib/progression.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { requiredTestValue } from '../test-required.ts'
import { drawRoutineEdit } from './routine-edit/routine-edit.test-util.ts'

vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))
const sheets = vi.hoisted(() => ({ exConfigSheet: vi.fn(), exercisePicker: vi.fn(), printPlanSheet: vi.fn() }))
vi.mock('../components/sheets/shared/react-sheet-parts.ts', async (orig) => ({
  ...(await orig<object>()),
}))
vi.mock('../components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<object>()),
  printPlanSheet: sheets.printPlanSheet,
  exercisePicker: sheets.exercisePicker,
  exConfigSheet: sheets.exConfigSheet,
}))
vi.mock('./routine-edit/react-routine-parts.ts', async (orig) => ({
  ...(await orig<object>()),
  BodyMap: () => null,
}))

const clone = (
  value: Pick<
    ProfileState,
    | 'week'
    | 'rotation'
    | 'unit'
    | 'restSec'
    | 'restPauseSec'
    | 'sound'
    | 'soundOnSilent'
    | 'timerFlash'
    | 'timedSetOvertime'
    | 'keepAwake'
    | 'theme'
    | 'accent'
    | 'body'
    | 'targetW'
    | 'rateGoal'
    | 'bodyweight'
    | 'routines'
    | 'dayPlan'
    | 'dayNotes'
    | 'dayForm'
    | 'measurements'
    | 'measurementEnabled'
    | 'customMeasurements'
    | 'measureUnit'
    | 'queue'
    | 'scheduleMode'
    | 'programmes'
    | 'programme'
    | 'exWeights'
    | 'workouts'
    | 'active'
    | 'customEx'
    | 'gifSize'
    | 'heatmapMetric'
    | 'volumeWarmups'
    | 'volumeBodyweight'
    | 'workoutView'
    | 'collapseCompleted'
    | 'exerciseView'
    | 'wc'
    | 'hints'
    | 'reminder'
    | 'effort'
    | 'equipProfiles'
    | 'activeEquipId'
    | 'equipFilterOn'
    | 'exNotes'
    | 'exAliases'
    | 'exShownName'
    | 'favEx'
    | 'weekStart'
    | 'wdec'
    | 'speedUnit'
    | 'barWeights'
    | 'plates'
    | 'loadKind'
    | 'dbLoad'
    | 'dumbbells'
    | 'stackWeights'
    | 'exUnit'
    | 'showWeightCard'
    | 'weighIn'
    | 'connStatus'
    | 'shareMap'
    | 'shareHide'
    | 'connLocal'
    | 'startFrom'
    | 'warmupAuto'
    | 'lastFrom'
    | 'progDefault'
    | 'logRef'
    | 'balanceTemplate'
    | 'balanceOverrides'
  >,
) => JSON.parse(JSON.stringify(value))

let root: TestRoot | null
let container: HTMLElementTagNameMap['div'] | null

function renderRoutine(routine: { prog?: string; excludeFromProgression?: boolean }) {
  const S = clone(DEF)
  S.routines = [{ id: 'r1', name: 'Push', emoji: 'dumbbell', ex: [], ...routine }]
  useStore.setState({ S, user: null })
  ;({ host: container, root } = drawRoutineEdit())
}

const rowTitled = (title: string) =>
  [...requiredTestValue(container).querySelectorAll<HTMLElement>('.lrow')].find(
    (r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title,
  )
const note = () =>
  requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.sect-b + .small.dim')).textContent

beforeEach(() => {
  localStorage.clear()
})
afterEach(() => {
  if (root) interact(() => requiredTestValue(root).unmount())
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
    interact(() => requiredTestValue(root).unmount())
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
    interact(() =>
      requiredTestValue(
        requiredTestValue(rowTitled('Deload routine')).querySelector<HTMLElement>('[role="switch"]'),
      ).click(),
    )
    expect(useStore.getState().S.routines[0].excludeFromProgression).toBe(true)
    interact(() =>
      requiredTestValue(
        requiredTestValue(rowTitled('Deload routine')).querySelector<HTMLElement>('[role="switch"]'),
      ).click(),
    )
    expect(useStore.getState().S.routines[0].excludeFromProgression).toBeUndefined()
  })
})
