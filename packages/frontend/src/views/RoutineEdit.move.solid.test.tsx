/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import appCss from 'virtual:opengym-selector-css'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { registerCustom } from '../lib/exercises.ts'
import { buildPlanBundle, parsePlan } from '../lib/plan-share.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { requiredTestValue } from '../test-required.ts'
import { drawRoutineEdit } from './routine-edit/routine-edit.test-util.ts'

const cssSource = appCss

const sheets = vi.hoisted(() => ({ exConfigSheet: vi.fn(), exercisePicker: vi.fn(), printPlanSheet: vi.fn() }))
const mocks = sheets
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))
vi.mock('../components/sheets/shared/react-sheet-parts.ts', async (orig) => ({
  ...(await orig<object>()),
}))
vi.mock('../components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<object>()),
  exercisePicker: sheets.exercisePicker,
  exConfigSheet: sheets.exConfigSheet,
}))
vi.mock('./routine-edit/react-routine-parts.ts', async (orig) => ({
  ...(await orig<object>()),
  BodyMap: () => null,
  printPlanSheet: sheets.printPlanSheet,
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
const custom = (id: string) => ({ id, n: id, bp: 'chest', eq: 'body weight', tg: 'chest', custom: true as const })
const entry = (id: string, setup: number, sg?: string) => ({
  id,
  sets: 3,
  reps: 5,
  weight: setup,
  note: `setup-${setup}`,
  ...(sg ? { sg } : {}),
})

let root: TestRoot | null
let container: HTMLElementTagNameMap['div'] | null

function setRoutine(
  ex: { sg?: string | undefined; id: string; sets: number; reps: number; weight: number; note: string }[],
) {
  const S = clone(DEF)
  S.routines = [{ id: 'r1', name: 'Move test', emoji: 'dumbbell', ex }]
  S.customEx = ['c1', 'c2', 'c3', 'c4'].map(custom)
  registerCustom(S.customEx) // setState skips what a save does; without it the rows have names only after a test that saved
  useStore.setState({ S, user: null })
}

function renderRoutine() {
  ;({ host: container, root } = drawRoutineEdit())
}

function itemFor(name: string) {
  return [...requiredTestValue(container).querySelectorAll<HTMLElement>('.item')].find((item) =>
    item.textContent.includes(name),
  )
}

// The name a screen reader hears carries the exercise ("Move Squat up", P4), so the row's two
// buttons are found by their place in the rail and the name is checked where it matters.
function moveButton(name: string, direction: string) {
  return requiredTestValue(itemFor(name)).querySelector<HTMLButtonElement>(
    /up|oben/i.test(direction) ? 'button.re-up' : 'button.re-down',
  )
}

function pointerActivateArea(button: HTMLElement | null) {
  // Model browser hit-testing: pointer-events:none removes the disabled button
  // from the target chain, exposing the clickable routine row underneath.
  const disabledRule = cssSource.match(/\.iconbtn:disabled\s*\{[^}]*\}/)?.[0] || ''
  const target = /pointer-events\s*:\s*none/.test(disabledRule) ? requiredTestValue(button).closest('.item') : button
  interact(() => {
    requiredTestValue(target).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    requiredTestValue(target).dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    if (!(target instanceof HTMLButtonElement && target.disabled)) {
      requiredTestValue(target).dispatchEvent(new MouseEvent('click', { bubbles: true }))
    }
  })
}

beforeEach(() => {
  localStorage.clear()
  mocks.exConfigSheet.mockClear()

  container = null

  root = null
})

afterEach(() => {
  if (root) interact(() => requiredTestValue(root).unmount())
  if (container) requiredTestValue(container).remove()
})

describe('routine move controls', () => {
  // #377: the arrows on a superset row move that one exercise, not the whole superset.
  it('moves a superset member inside its superset and persists complete occurrences', () => {
    setRoutine([entry('c1', 10, 'g'), entry('c2', 20, 'g'), entry('c3', 30, 'g'), entry('c4', 40)])
    renderRoutine()

    interact(() => requiredTestValue(moveButton('setup-10', 'Move down')).click())

    const moved = useStore.getState().S.routines[0].ex
    expect(moved).toEqual([entry('c2', 20, 'g'), entry('c1', 10, 'g'), entry('c3', 30, 'g'), entry('c4', 40)])
    expect(JSON.parse(requiredTestValue(localStorage.getItem('gym_state_v1'))).routines[0].ex).toEqual(moved)
  })

  it('takes the last member out of its superset, where it stands, and the next press moves it on', () => {
    setRoutine([entry('c1', 10, 'g'), entry('c2', 20, 'g'), entry('c3', 30, 'g'), entry('c4', 40)])
    renderRoutine()
    expect(requiredTestValue(moveButton('setup-30', 'Move down')).title).toBe('Move out of the superset')
    expect(requiredTestValue(moveButton('setup-20', 'Move down')).title).toBe('Move down')

    interact(() => requiredTestValue(moveButton('setup-30', 'Move down')).click())
    expect(useStore.getState().S.routines[0].ex).toEqual([
      entry('c1', 10, 'g'),
      entry('c2', 20, 'g'),
      entry('c3', 30),
      entry('c4', 40),
    ])

    interact(() => requiredTestValue(moveButton('setup-30', 'Move down')).click())
    expect(useStore.getState().S.routines[0].ex).toEqual([
      entry('c1', 10, 'g'),
      entry('c2', 20, 'g'),
      entry('c4', 40),
      entry('c3', 30),
    ])
  })

  it('a superset member on the first row can still leave upward; a superset of two dissolves', () => {
    setRoutine([entry('c1', 10, 'g'), entry('c2', 20, 'g'), entry('c3', 30)])
    renderRoutine()
    const up = moveButton('setup-10', 'Move up')
    expect(requiredTestValue(up).disabled).toBe(false)
    expect(requiredTestValue(up).title).toBe('Move out of the superset')

    interact(() => requiredTestValue(up).click())
    expect(useStore.getState().S.routines[0].ex).toEqual([entry('c1', 10), entry('c2', 20), entry('c3', 30)])
    expect(requiredTestValue(moveButton('setup-10', 'Move up')).disabled).toBe(true)
  })

  it('a single exercise jumps a whole superset and does not join it', () => {
    setRoutine([entry('c3', 30), entry('c1', 10, 'g'), entry('c2', 20, 'g')])
    renderRoutine()

    interact(() => requiredTestValue(moveButton('setup-30', 'Move down')).click())
    expect(useStore.getState().S.routines[0].ex).toEqual([entry('c1', 10, 'g'), entry('c2', 20, 'g'), entry('c3', 30)])
  })

  it('moves the selected duplicate occurrence without aliasing its configuration', () => {
    setRoutine([entry('c1', 10), entry('c2', 20), entry('c1', 30)])
    renderRoutine()

    interact(() => requiredTestValue(moveButton('setup-30', 'Move up')).click())

    expect(useStore.getState().S.routines[0].ex).toEqual([entry('c1', 10), entry('c1', 30), entry('c2', 20)])
  })

  it('moves a standalone occurrence down with every configuration field intact', () => {
    const selected = {
      ...entry('c1', 10),
      mode: 'reps',
      prog: 'double',
      repsMin: 4,
      repsMax: 12,
      side: true,
      warmupSets: 2,
      intensifier: { type: 'restpause', pauseSec: 20 },
    }
    setRoutine([selected, entry('c2', 20), entry('c3', 30)])
    renderRoutine()

    interact(() => requiredTestValue(moveButton('setup-10', 'Move down')).click())

    expect(useStore.getState().S.routines[0].ex).toEqual([entry('c2', 20), selected, entry('c3', 30)])
  })

  it('disables unit-boundary directions without cleaning or persisting state', () => {
    setRoutine([entry('c1', 10, 'orphan'), entry('c2', 20)])
    renderRoutine()
    const before = useStore.getState().S

    expect(requiredTestValue(moveButton('c1', 'Move up')).disabled).toBe(true)
    expect(requiredTestValue(moveButton('c2', 'Move down')).disabled).toBe(true)
    interact(() => requiredTestValue(moveButton('c1', 'Move up')).click())

    expect(useStore.getState().S).toBe(before)
    expect(useStore.getState().S.routines[0].ex[0].sg).toBe('orphan')
    expect(localStorage.getItem('gym_state_v1')).toBeNull()
  })

  it('keeps pointer activation in both disabled boundary areas isolated from the routine row', () => {
    setRoutine([entry('c1', 10, 'orphan'), entry('c2', 20)])
    renderRoutine()
    const before = useStore.getState().S
    const firstUp = moveButton('c1', 'Move up')
    const lastDown = moveButton('c2', 'Move down')

    expect(requiredTestValue(firstUp).disabled).toBe(true)
    expect(requiredTestValue(lastDown).disabled).toBe(true)
    pointerActivateArea(firstUp)
    pointerActivateArea(lastDown)

    expect(mocks.exConfigSheet).not.toHaveBeenCalled()
    expect(useStore.getState().S).toBe(before)
    expect(useStore.getState().S.routines[0].ex[0].sg).toBe('orphan')
    expect(localStorage.getItem('gym_state_v1')).toBeNull()
  })

  it('retains reordered occurrence order and grouping through plan export and import', () => {
    setRoutine([entry('c1', 10, 'g'), entry('c2', 20, 'g'), entry('c3', 30)])
    renderRoutine()
    interact(() => requiredTestValue(moveButton('setup-10', 'Move down')).click())

    const parsed = parsePlan(JSON.stringify(buildPlanBundle(useStore.getState().S, 'Move test')))
    expect(parsed.routines[0].ex).toEqual([entry('c2', 20, 'g'), entry('c1', 10, 'g'), entry('c3', 30)])
  })
})
