/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The drag handle on pointer devices (#277, #114): a visible grip with a grab cursor, and a mouse
// press on it picks the row up at once. The long press everywhere else is unchanged.
import appCss from 'virtual:opengym-selector-css'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const sheets = vi.hoisted(() => ({ exConfigSheet: vi.fn(), exercisePicker: vi.fn(), printPlanSheet: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))
vi.mock('../components/sheets/shared/react-sheet-parts.ts', async (orig) => ({
  ...(await orig<object>()),
  exConfigSheet: sheets.exConfigSheet,
}))
vi.mock('../components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<object>()),
  exercisePicker: sheets.exercisePicker,
}))
vi.mock('./routine-edit/react-routine-parts.ts', async (orig) => ({
  ...(await orig<object>()),
  BodyMap: () => null,
  printPlanSheet: sheets.printPlanSheet,
}))

import { ROUTINE_LONG_PRESS_MS } from './routine-edit/reorder.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { requiredTestValue } from '../test-required.ts'
import { drawRoutineEdit } from './routine-edit/routine-edit.test-util.ts'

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
const configured = (id: string, extra = {}) => ({ id, mode: 'reps', sets: 3, reps: 5, weight: 0, ...extra })
let root: TestRoot
let host: HTMLElementTagNameMap['div']

function stateFor(entries: { id: string; mode: string; sets: number; reps: number; weight: number }[]) {
  const S = clone(DEF)
  S.routines = [{ id: 'r1', name: 'Drag routine', emoji: 'dumbbell', prog: 'linear', ex: entries }]
  return S
}
function rect(top: number, height: number, left = 20, width = 340) {
  return {
    x: left,
    y: top,
    left,
    right: left + width,
    top,
    bottom: top + height,
    width,
    height,
    toJSON() {
      return { ...this }
    },
  }
}
const rows = () => [...requiredTestValue(host).querySelectorAll<HTMLElement>('[data-routine-row]')]
function geometry(heights = rows().map(() => 70)) {
  const list = requiredTestValue(host).querySelector<HTMLElement>('.routine-list')
  let top = 100
  const tops: number[] = [],
    bottoms: number[] = [],
    centers: number[] = []
  rows().forEach((row, i) => {
    const height = heights[i] ?? 70
    tops.push(top)
    bottoms.push(top + height)
    centers.push(top + height / 2)
    vi.spyOn(row, 'getBoundingClientRect').mockImplementation(() => rect(tops[i], height))
    top += height + 10
  })
  const listRect = rect(80, top - 80)
  Object.defineProperty(list, 'getBoundingClientRect', {
    value: () => ({ ...listRect, toJSON: () => ({}) }),
    configurable: true,
  })
  return { list, tops, bottoms, centers, listRect }
}
function mount(entries: { id: string; mode: string; sets: number; reps: number; weight: number }[]) {
  useStore.setState({ S: stateFor(entries), user: null })
  ;({ host, root } = drawRoutineEdit())
  return geometry()
}
function pointer(
  target: HTMLElement | null,
  type: string,
  { id = 7, kind = 'touch', primary = true, button = 0, x = 120, y = 120 } = {},
) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  for (const [key, value] of Object.entries({
    pointerId: id,
    pointerType: kind,
    isPrimary: primary,
    button,
    clientX: x,
    clientY: y,
  })) {
    Object.defineProperty(event, key, { configurable: true, value })
  }
  interact(() => requiredTestValue(target).dispatchEvent(event))
  return event
}
const exercises = () => useStore.getState().S.routines[0].ex

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => window.setTimeout(() => cb(Date.now()), 16))
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => window.clearTimeout(id))
  localStorage.clear()
  Object.values(sheets).forEach((mock) => mock.mockReset())
})
afterEach(() => {
  if (root) interact(() => root.unmount())
  host?.remove()
  vi.clearAllTimers()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const grip = (i: number) => rows()[i].querySelector<HTMLElement>('[data-drag-handle]')
const cssSource = appCss

describe('routine drag handle', () => {
  it('puts a grip on every row, out of the accessibility tree, named for what it does', () => {
    mount([configured('1001'), configured('1002')])
    expect(rows().map((row) => !!row.querySelector('.item [data-drag-handle] svg'))).toEqual([true, true])
    expect(requiredTestValue(grip(0)).getAttribute('aria-hidden')).toBe('true')
    expect(requiredTestValue(grip(0)).getAttribute('title')).toBe('Reorder exercises')
  })

  it('shows the grip, with a grab cursor, only where there is a mouse or trackpad', () => {
    const base = cssSource.match(/\.routine-grip\{[^}]*\}/)?.[0] || ''
    expect(base).toMatch(/display:none/)
    expect(base).toMatch(/cursor:grab/)
    const fine = cssSource.match(/@media \(hover:hover\) and \(pointer:fine\)\{\s*\.routine-grip\{display:flex\}/)
    expect(fine).toBeTruthy()
    expect(cssSource).toMatch(/\.routine-list\.is-reordering,\.routine-list\.is-reordering \*\{cursor:grabbing\}/)
  })

  it('keeps the list one column on a computer, where #app lists otherwise go two-up', () => {
    // The reorder reads rows top to bottom; in two columns a drop landed in the wrong place.
    expect(cssSource).toMatch(/@media \(min-width:1000px\)\{[\s\S]*#app \.list\{display:grid/)
    expect(cssSource).toMatch(/#app \.list\.routine-list\{display:flex;flex-direction:column\}/)
  })

  it('picks the row up at once under a mouse and drops it where it is let go', () => {
    const layout = mount([configured('a'), configured('b'), configured('c'), configured('d')])
    const down = pointer(grip(0), 'pointerdown', { kind: 'mouse', y: layout.centers[0] })
    // No hold: lifted on the press itself, and the press does not go on to select text.
    expect(rows()[0].classList.contains('is-dragging')).toBe(true)
    expect(down.defaultPrevented).toBe(true)
    pointer(grip(0), 'pointermove', { kind: 'mouse', y: layout.centers[2] + 1 })
    pointer(grip(0), 'pointerup', { kind: 'mouse', y: layout.centers[2] + 1 })
    expect(exercises().map((e) => e.id)).toEqual(['b', 'c', 'a', 'd'])
    // The click that follows the drop does not open the exercise's settings.
    interact(() => requiredTestValue(grip(2)).click())
    expect(sheets.exConfigSheet).not.toHaveBeenCalled()
  })

  it('leaves a click on the grip without a move as nothing at all', () => {
    const layout = mount([configured('a'), configured('b')])
    pointer(grip(1), 'pointerdown', { kind: 'mouse', y: layout.centers[1] })
    pointer(grip(1), 'pointerup', { kind: 'mouse', y: layout.centers[1] })
    interact(() => requiredTestValue(grip(1)).click())
    expect(exercises().map((e) => e.id)).toEqual(['a', 'b'])
    expect(sheets.exConfigSheet).not.toHaveBeenCalled()
  })

  it('keeps the long press for a mouse on the rest of the row, and for a finger on the grip', () => {
    const layout = mount([configured('a'), configured('b')])
    const item = rows()[0].querySelector<HTMLElement>('.item')
    pointer(item, 'pointerdown', { kind: 'mouse', y: layout.centers[0] })
    expect(rows()[0].classList.contains('is-dragging')).toBe(false)
    interact(() => vi.advanceTimersByTime(ROUTINE_LONG_PRESS_MS))
    expect(rows()[0].classList.contains('is-dragging')).toBe(true)
    pointer(item, 'pointercancel', { kind: 'mouse', y: layout.centers[0] })

    interact(() => vi.advanceTimersByTime(200))
    const touch = pointer(grip(1), 'pointerdown', { kind: 'touch', y: layout.centers[1] })
    expect(touch.defaultPrevented).toBe(false)
    expect(rows()[1].classList.contains('is-dragging')).toBe(false)
    interact(() => vi.advanceTimersByTime(ROUTINE_LONG_PRESS_MS))
    expect(rows()[1].classList.contains('is-dragging')).toBe(true)
  })

  it('ignores a right-click on the grip', () => {
    const layout = mount([configured('a'), configured('b')])
    pointer(grip(0), 'pointerdown', { kind: 'mouse', button: 2, y: layout.centers[0] })
    expect(rows()[0].classList.contains('is-dragging')).toBe(false)
  })
})
