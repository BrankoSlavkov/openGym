/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const sheets = vi.hoisted(() => ({ exConfigSheet: vi.fn(), exercisePicker: vi.fn(), printPlanSheet: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))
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

import { ROUTINE_DRAG_SLOP, ROUTINE_LONG_PRESS_MS, reorderRoutineUnit } from './routine-edit/reorder.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import type { RoutineSlot } from '../lib/domain-types.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { requiredTestValue } from '../test-required.ts'
import { drawRoutineEdit } from './routine-edit/routine-edit.test-util.ts'

const clone = (
  value:
    | Pick<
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
      >
    | RoutineSlot[],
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
function remountCurrentState() {
  ;({ host, root } = drawRoutineEdit())
  return geometry()
}
function pointer(
  target: HTMLElement | Document,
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
  interact(() => target.dispatchEvent(event))
  return event
}
function lift(row: HTMLElement, y: number, x = 120) {
  pointer(requiredTestValue(row.querySelector<HTMLElement>('.item')), 'pointerdown', { x, y })
  interact(() => vi.advanceTimersByTime(ROUTINE_LONG_PRESS_MS))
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

describe('routine long-press reorder', () => {
  it('exports the frozen threshold/slop and keeps a short press as a normal click', () => {
    expect(ROUTINE_LONG_PRESS_MS).toBe(380)
    expect(ROUTINE_DRAG_SLOP).toBe(8)
    const layout = mount([configured('1001'), configured('1002')])
    const item = rows()[0].querySelector<HTMLElement>('.item')
    pointer(requiredTestValue(item), 'pointerdown', { y: layout.centers[0] })
    interact(() => vi.advanceTimersByTime(379))
    expect(requiredTestValue(host).querySelector<HTMLElement>('.is-dragging')).toBeNull()
    pointer(requiredTestValue(item), 'pointerup', { y: layout.centers[0] })
    interact(() => requiredTestValue(requiredTestValue(item).querySelector<HTMLElement>('.tap-main')).click())
    expect(sheets.exConfigSheet).toHaveBeenCalledOnce()
    expect(exercises().map((e) => e.id)).toEqual(['1001', '1002'])
  })

  it('lifts at exactly 380 ms and yields pre-lift movement strictly over 8 px to scrolling', () => {
    let layout = mount([configured('1001'), configured('1002')])
    let item = rows()[0].querySelector<HTMLElement>('.item')
    pointer(requiredTestValue(item), 'pointerdown', { x: 100, y: layout.centers[0] })
    const atEight = pointer(requiredTestValue(item), 'pointermove', { x: 108, y: layout.centers[0] })
    expect(atEight.defaultPrevented).toBe(false)
    interact(() => vi.advanceTimersByTime(380))
    expect(rows()[0].classList.contains('is-dragging')).toBe(true)
    pointer(requiredTestValue(item), 'pointercancel', { x: 108, y: layout.centers[0] })

    interact(() => root.unmount())
    requiredTestValue(host).remove()

    layout = mount([configured('1001'), configured('1002')])
    item = rows()[0].querySelector<HTMLElement>('.item')
    pointer(requiredTestValue(item), 'pointerdown', { x: 100, y: layout.centers[0] })
    const atNine = pointer(requiredTestValue(item), 'pointermove', { x: 109, y: layout.centers[0] })
    interact(() => vi.advanceTimersByTime(380))
    expect(atNine.defaultPrevented).toBe(false)
    expect(requiredTestValue(host).querySelector<HTMLElement>('.is-dragging')).toBeNull()
  })

  it('owns active movement, renders an indicator, and suppresses the compatibility click after cancel', () => {
    const layout = mount([configured('1001'), configured('1002'), configured('1003')])
    const row = rows()[1],
      item = row.querySelector<HTMLElement>('.item')
    const capture = vi.fn(),
      release = vi.fn()
    requiredTestValue(item).setPointerCapture = capture
    requiredTestValue(item).releasePointerCapture = release
    lift(row, layout.centers[1])
    expect(capture).toHaveBeenCalledWith(7)
    expect(row.classList.contains('is-dragging')).toBe(true)
    expect(requiredTestValue(host).querySelector<HTMLElement>('[data-testid="routine-drop-indicator"]')).toBeTruthy()
    const move = pointer(requiredTestValue(item), 'pointermove', { y: layout.centers[2] })
    expect(move.defaultPrevented).toBe(true)
    pointer(requiredTestValue(item), 'pointercancel', { y: layout.centers[2] })
    expect(release).toHaveBeenCalledWith(7)
    interact(() => requiredTestValue(requiredTestValue(item).querySelector<HTMLElement>('.tap-main')).click())
    expect(sheets.exConfigSheet).not.toHaveBeenCalled()
    expect(exercises().map((e) => e.id)).toEqual(['1001', '1002', '1003'])
  })

  it('moves across measured slots and persists one complete changed order', () => {
    const layout = mount([configured('a'), configured('b'), configured('c'), configured('d')])
    const before = localStorage.getItem('gym_state_v1')
    // On the instance: happy-dom binds Storage methods on first use, so a prototype spy misses once any test wrote first
    const writes = vi.spyOn(localStorage, 'setItem')
    const row = rows()[0],
      item = row.querySelector<HTMLElement>('.item')
    lift(row, layout.centers[0])
    pointer(requiredTestValue(item), 'pointermove', { y: layout.centers[2] + 1 })
    pointer(requiredTestValue(item), 'pointerup', { y: layout.centers[2] + 1 })
    expect(exercises().map((e) => e.id)).toEqual(['b', 'c', 'a', 'd'])
    expect(
      JSON.parse(requiredTestValue(localStorage.getItem('gym_state_v1'))).routines[0].ex.map(
        (e: { id: string }) => e.id,
      ),
    ).toEqual(['b', 'c', 'a', 'd'])
    expect(localStorage.getItem('gym_state_v1')).not.toBe(before)
    // one save of the copy (beside it the write id other tabs read, useStore persist)
    expect(writes.mock.calls.filter(([k]) => k === 'gym_state_v1')).toHaveLength(1)
  })

  it('suppresses the compatibility click after a successful changed drop', () => {
    const layout = mount([configured('a'), configured('b'), configured('c')])
    const item = rows()[0].querySelector<HTMLElement>('.item')
    lift(rows()[0], layout.centers[0])
    pointer(requiredTestValue(item), 'pointermove', { y: layout.centers[2] + 1 })
    pointer(requiredTestValue(item), 'pointerup', { y: layout.centers[2] + 1 })
    expect(exercises().map((e) => e.id)).toEqual(['b', 'c', 'a'])

    interact(() => requiredTestValue(requiredTestValue(item).querySelector<HTMLElement>('.tap-main')).click())
    expect(sheets.exConfigSheet).not.toHaveBeenCalled()
  })

  it('lets a real tap shortly after a drop open the row again', () => {
    const layout = mount([configured('a'), configured('b'), configured('c')])
    const item = rows()[0].querySelector<HTMLElement>('.item')
    lift(rows()[0], layout.centers[0])
    pointer(requiredTestValue(item), 'pointermove', { y: layout.centers[2] + 1 })
    pointer(requiredTestValue(item), 'pointerup', { y: layout.centers[2] + 1 })
    expect(exercises().map((e) => e.id)).toEqual(['b', 'c', 'a'])

    interact(() => vi.advanceTimersByTime(200))
    const target = rows()[1].querySelector<HTMLElement>('.item')
    pointer(requiredTestValue(target), 'pointerdown', { y: layout.centers[1] })
    pointer(requiredTestValue(target), 'pointerup', { y: layout.centers[1] })
    interact(() => requiredTestValue(requiredTestValue(target).querySelector<HTMLElement>('.tap-main')).click())
    expect(sheets.exConfigSheet).toHaveBeenCalledTimes(1)
  })

  it('never eats a tap that starts with its own pointerdown, even right after a drop', () => {
    const layout = mount([configured('a'), configured('b'), configured('c')])
    const item = rows()[0].querySelector<HTMLElement>('.item')
    lift(rows()[0], layout.centers[0])
    pointer(requiredTestValue(item), 'pointermove', { y: layout.centers[2] + 1 })
    pointer(requiredTestValue(item), 'pointerup', { y: layout.centers[2] + 1 })

    const target = rows()[1].querySelector<HTMLElement>('.item')
    pointer(requiredTestValue(target), 'pointerdown', { y: layout.centers[1] })
    pointer(requiredTestValue(target), 'pointerup', { y: layout.centers[1] })
    interact(() => requiredTestValue(requiredTestValue(target).querySelector<HTMLElement>('.tap-main')).click())
    expect(sheets.exConfigSheet).toHaveBeenCalledTimes(1)
  })

  it('moves a whole grouped unit, never splits another group, and preserves every occurrence payload', () => {
    const pairA = configured('dup', { sg: 'pair', weight: 11, note: 'first', future: { a: 1 } })
    const pairB = configured('dup', { sg: 'pair', weight: 22, note: 'second', future: { b: 2 } })
    const layout = mount([pairA, pairB, configured('c'), configured('d')])
    const row = rows()[1],
      item = row.querySelector<HTMLElement>('.item')
    lift(row, layout.centers[1])
    expect(
      rows()
        .slice(0, 2)
        .every((node) => node.classList.contains('is-dragging')),
    ).toBe(true)
    pointer(requiredTestValue(item), 'pointermove', { y: layout.listRect.bottom - 1 })
    pointer(requiredTestValue(item), 'pointerup', { y: layout.listRect.bottom - 1 })
    expect(exercises()).toEqual([configured('c'), configured('d'), pairA, pairB])

    interact(() => root.unmount())
    requiredTestValue(host).remove()

    const splitLayout = mount([
      configured('a'),
      configured('b', { sg: 'g' }),
      configured('c', { sg: 'g' }),
      configured('tail'),
    ])
    const tail = rows()[3],
      tailItem = tail.querySelector<HTMLElement>('.item')
    lift(tail, splitLayout.centers[3])
    const betweenMembers = (splitLayout.bottoms[1] + splitLayout.tops[2]) / 2
    pointer(requiredTestValue(tailItem), 'pointermove', { y: betweenMembers })
    pointer(requiredTestValue(tailItem), 'pointerup', { y: betweenMembers })
    expect(exercises().map((e) => e.id)).toEqual(['a', 'tail', 'b', 'c'])
  })

  it('moves the selected duplicate occurrence rather than finding by catalogue id', () => {
    const first = configured('dup', { weight: 10, reps: 3, note: 'first' })
    const second = configured('dup', { weight: 20, reps: 9, note: 'second' })
    const layout = mount([first, configured('middle'), second, configured('tail')])
    const row = rows()[2],
      item = row.querySelector<HTMLElement>('.item')
    lift(row, layout.centers[2])
    pointer(requiredTestValue(item), 'pointermove', { y: layout.tops[0] + 1 })
    pointer(requiredTestValue(item), 'pointerup', { y: layout.tops[0] + 1 })
    expect(exercises()).toEqual([second, first, configured('middle'), configured('tail')])
  })

  it('cancels without persistence on outside release, lost capture, Escape, blur, hidden document, or second pointer', () => {
    const cancelCases = ['outside', 'lost', 'escape', 'blur', 'hidden', 'second']
    for (const cancel of cancelCases) {
      if (root) {
        interact(() => root.unmount())
        requiredTestValue(host).remove()
      }
      const layout = mount([configured('a'), configured('b'), configured('c')])
      const row = rows()[0],
        item = row.querySelector<HTMLElement>('.item')
      const before = localStorage.getItem('gym_state_v1')
      lift(row, layout.centers[0])
      pointer(requiredTestValue(item), 'pointermove', { y: layout.centers[2] })
      if (cancel === 'outside')
        pointer(requiredTestValue(item), 'pointerup', { x: layout.listRect.right + 20, y: layout.centers[2] })
      if (cancel === 'lost') pointer(requiredTestValue(item), 'lostpointercapture', { y: layout.centers[2] })
      if (cancel === 'escape')
        interact(() =>
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })),
        )
      if (cancel === 'blur') interact(() => window.dispatchEvent(new Event('blur')))
      if (cancel === 'hidden') {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
        interact(() => document.dispatchEvent(new Event('visibilitychange')))
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
      }
      if (cancel === 'second')
        pointer(requiredTestValue(rows()[1].querySelector<HTMLElement>('.item')), 'pointerdown', {
          id: 8,
          y: layout.centers[1],
        })
      expect(
        exercises().map((e) => e.id),
        cancel,
      ).toEqual(['a', 'b', 'c'])
      expect(localStorage.getItem('gym_state_v1'), cancel).toBe(before)
      expect(requiredTestValue(host).querySelector<HTMLElement>('.is-dragging'), cancel).toBeNull()
    }
  })

  it('ignores non-primary/control pointers and leaves accessible move buttons working', () => {
    const layout = mount([configured('a'), configured('b')])
    const down = requiredTestValue(host).querySelector<HTMLButtonElement>('button.re-down')
    pointer(requiredTestValue(down), 'pointerdown', { y: layout.centers[0] })
    interact(() => vi.advanceTimersByTime(380))
    expect(requiredTestValue(host).querySelector<HTMLElement>('.is-dragging')).toBeNull()
    interact(() => requiredTestValue(down).click())
    expect(exercises().map((e) => e.id)).toEqual(['b', 'a'])
    const item = rows()[0].querySelector<HTMLElement>('.item')
    pointer(requiredTestValue(item), 'pointerdown', { primary: false, y: layout.centers[0] })
    interact(() => vi.advanceTimersByTime(380))
    expect(requiredTestValue(host).querySelector<HTMLElement>('.is-dragging')).toBeNull()
  })

  it('autoscrolls only after lift and stops frames on cancel', () => {
    mount([configured('a'), configured('b'), configured('c'), configured('d')])
    requiredTestValue(host).style.overflowY = 'auto'
    Object.defineProperty(host, 'clientHeight', { configurable: true, value: 320 })
    Object.defineProperty(host, 'scrollHeight', { configurable: true, value: 900 })
    requiredTestValue(host).scrollTop = 100
    vi.spyOn(host, 'getBoundingClientRect').mockImplementation(() => rect(0, 320))
    const row = rows()[2],
      item = row.querySelector<HTMLElement>('.item')
    pointer(requiredTestValue(item), 'pointerdown', { y: 310 })
    interact(() => vi.advanceTimersByTime(16))
    expect(requiredTestValue(host).scrollTop).toBe(100)
    interact(() => vi.advanceTimersByTime(ROUTINE_LONG_PRESS_MS - 16 + 16))
    expect(requiredTestValue(host).scrollTop).toBeGreaterThan(100)
    pointer(requiredTestValue(item), 'pointercancel', { y: 310 })
    const stopped = requiredTestValue(host).scrollTop
    interact(() => vi.advanceTimersByTime(64))
    expect(requiredTestValue(host).scrollTop).toBe(stopped)
  })

  it('fails closed when row geometry disappears during an active drag', () => {
    const layout = mount([configured('a'), configured('b'), configured('c')])
    const row = rows()[0],
      item = row.querySelector<HTMLElement>('.item')
    const before = localStorage.getItem('gym_state_v1')
    lift(row, layout.centers[0])
    // Return no geometry to model the row disappearing during the drag.
    Object.defineProperty(rows()[1], 'getBoundingClientRect', { value: () => undefined })
    pointer(requiredTestValue(item), 'pointermove', { y: layout.centers[2] })
    pointer(requiredTestValue(item), 'pointerup', { y: layout.centers[2] })
    expect(exercises().map((e) => e.id)).toEqual(['a', 'b', 'c'])
    expect(localStorage.getItem('gym_state_v1')).toBe(before)
    expect(requiredTestValue(host).querySelector<HTMLElement>('.is-dragging')).toBeNull()
  })

  it('cleans pending and active gestures on unmount without late writes', () => {
    const layout = mount([configured('a'), configured('b')])
    const item = rows()[0].querySelector<HTMLElement>('.item')
    const before = localStorage.getItem('gym_state_v1')
    pointer(requiredTestValue(item), 'pointerdown', { y: layout.centers[0] })
    interact(() => root.unmount())

    interact(() => vi.advanceTimersByTime(1000))
    expect(localStorage.getItem('gym_state_v1')).toBe(before)

    const activeLayout = mount([configured('a'), configured('b')])
    const activeItem = rows()[0].querySelector<HTMLElement>('.item')
    const release = vi.fn()
    requiredTestValue(activeItem).releasePointerCapture = release
    lift(rows()[0], activeLayout.centers[0])
    interact(() => root.unmount())

    interact(() => vi.advanceTimersByTime(1000))
    expect(release).toHaveBeenCalledWith(7)
    expect(localStorage.getItem('gym_state_v1')).toBe(before)
  })

  it('covers reverse measured slots and an unchanged original slot', () => {
    let layout = mount([configured('a'), configured('b'), configured('c'), configured('d')])
    let item = rows()[3].querySelector<HTMLElement>('.item')
    lift(rows()[3], layout.centers[3])
    pointer(requiredTestValue(item), 'pointermove', { y: layout.tops[1] + 1 })
    pointer(requiredTestValue(item), 'pointerup', { y: layout.tops[1] + 1 })
    expect(exercises().map((e) => e.id)).toEqual(['a', 'd', 'b', 'c'])

    interact(() => root.unmount())
    requiredTestValue(host).remove()

    layout = mount([configured('a'), configured('b'), configured('c')])
    const before = localStorage.getItem('gym_state_v1')
    item = rows()[1].querySelector<HTMLElement>('.item')
    lift(rows()[1], layout.centers[1])
    pointer(requiredTestValue(item), 'pointermove', { y: layout.centers[1] + ROUTINE_DRAG_SLOP + 1 })
    pointer(requiredTestValue(item), 'pointerup', { y: layout.centers[1] + ROUTINE_DRAG_SLOP + 1 })
    expect(exercises().map((e) => e.id)).toEqual(['a', 'b', 'c'])
    expect(localStorage.getItem('gym_state_v1')).toBe(before)
  })

  it('reads the persisted changed order back after a fresh remount', () => {
    const layout = mount([configured('a'), configured('b'), configured('c')])
    const item = rows()[0].querySelector<HTMLElement>('.item')
    lift(rows()[0], layout.centers[0])
    pointer(requiredTestValue(item), 'pointermove', { y: layout.centers[2] + 1 })
    pointer(requiredTestValue(item), 'pointerup', { y: layout.centers[2] + 1 })
    const saved = JSON.parse(requiredTestValue(localStorage.getItem('gym_state_v1')))
    interact(() => root.unmount())
    requiredTestValue(host).remove()

    useStore.setState({ S: saved, user: null })
    remountCurrentState()
    expect(exercises().map((e) => e.id)).toEqual(['b', 'c', 'a'])
  })

  it('cancels active ownership for a second pointer outside the list and pending lost capture', () => {
    let layout = mount([configured('a'), configured('b'), configured('c')])
    let item = rows()[0].querySelector<HTMLElement>('.item')
    const before = localStorage.getItem('gym_state_v1')
    lift(rows()[0], layout.centers[0])
    pointer(requiredTestValue(item), 'pointermove', { y: layout.centers[2] })
    pointer(document.body, 'pointerdown', { id: 8, y: 20 })
    pointer(requiredTestValue(item), 'pointerup', { y: layout.centers[2] })
    expect(exercises().map((e) => e.id)).toEqual(['a', 'b', 'c'])
    expect(localStorage.getItem('gym_state_v1')).toBe(before)
    expect(requiredTestValue(host).querySelector<HTMLElement>('.is-dragging')).toBeNull()

    interact(() => root.unmount())
    requiredTestValue(host).remove()

    layout = mount([configured('a'), configured('b')])
    item = rows()[0].querySelector<HTMLElement>('.item')
    pointer(requiredTestValue(item), 'pointerdown', { y: layout.centers[0] })
    pointer(requiredTestValue(item), 'lostpointercapture', { y: layout.centers[0] })
    interact(() => vi.advanceTimersByTime(ROUTINE_LONG_PRESS_MS))
    expect(requiredTestValue(host).querySelector<HTMLElement>('.is-dragging')).toBeNull()
  })

  it('cancels when equal serialized exercises acquire a new current routine/list identity', () => {
    let layout = mount([configured('a'), configured('b'), configured('c')])
    let item = rows()[0].querySelector<HTMLElement>('.item')
    lift(rows()[0], layout.centers[0])
    pointer(requiredTestValue(item), 'pointermove', { y: layout.centers[2] })
    interact(() =>
      useStore.getState().update((s) => {
        const current = s.routines[0]
        s.routines[0] = { ...current, ex: clone(current.ex) }
      }),
    )
    pointer(requiredTestValue(item), 'pointerup', { y: layout.centers[2] })
    expect(exercises().map((e) => e.id)).toEqual(['a', 'b', 'c'])
    expect(requiredTestValue(host).querySelector<HTMLElement>('.is-dragging')).toBeNull()

    interact(() => root.unmount())
    requiredTestValue(host).remove()

    layout = mount([configured('a'), configured('b')])
    item = rows()[0].querySelector<HTMLElement>('.item')
    pointer(requiredTestValue(item), 'pointerdown', { y: layout.centers[0] })
    interact(() =>
      useStore.getState().update((s) => {
        const current = s.routines[0]
        s.routines[0] = { ...current, ex: clone(current.ex) }
      }),
    )
    interact(() => vi.advanceTimersByTime(ROUTINE_LONG_PRESS_MS))
    expect(requiredTestValue(host).querySelector<HTMLElement>('.is-dragging')).toBeNull()
  })

  it('never owns nested link, Move up, or Move down controls', () => {
    const layout = mount([configured('a'), configured('b')])
    const controls = [
      rows()[1].querySelector<HTMLButtonElement>('button[title]'),
      rows()[1].querySelector<HTMLButtonElement>('button.re-up'),
      rows()[1].querySelector<HTMLButtonElement>('button.re-down'),
    ]
    for (const control of controls) {
      pointer(requiredTestValue(control), 'pointerdown', { y: layout.centers[1] })
      interact(() => vi.advanceTimersByTime(ROUTINE_LONG_PRESS_MS))
      expect(requiredTestValue(host).querySelector<HTMLElement>('.is-dragging')).toBeNull()
      pointer(requiredTestValue(control), 'pointerup', { y: layout.centers[1] })
    }
  })

  it('falls back to page/window autoscroll without a nested scroll host', () => {
    mount([configured('a'), configured('b'), configured('c')])
    const rootElement = document.documentElement
    Object.defineProperty(document, 'scrollingElement', { configurable: true, value: rootElement })
    Object.defineProperty(rootElement, 'clientHeight', { configurable: true, value: 300 })
    Object.defineProperty(rootElement, 'scrollHeight', { configurable: true, value: 900 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 300 })
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 100 })
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation((_, delta) => {
      window.scrollY += delta
    })
    const item = rows()[2].querySelector<HTMLElement>('.item')
    lift(rows()[2], 295)
    interact(() => vi.advanceTimersByTime(16))
    expect(scrollBy).toHaveBeenCalled()
    expect(window.scrollY).toBeGreaterThan(100)
    pointer(requiredTestValue(item), 'pointercancel', { y: 295 })
  })

  it('invalidates ownership before cleanup synchronously emits lost capture', () => {
    const layout = mount([configured('a'), configured('b')])
    const item = rows()[0].querySelector<HTMLElement>('.item')
    const release = vi.fn((pointerId) =>
      pointer(document, 'lostpointercapture', { id: pointerId, y: layout.centers[0] }),
    )
    requiredTestValue(item).releasePointerCapture = release
    lift(rows()[0], layout.centers[0])
    interact(() => root.unmount())

    expect(release).toHaveBeenCalledTimes(1)
  })
})

describe('reorderRoutineUnit', () => {
  it('splices complete units at canonical slots and cleans true orphans', () => {
    const items = [
      configured('a', { sg: 'pair' }),
      configured('b', { sg: 'pair' }),
      configured('c', { sg: 'orphan' }),
      configured('d'),
    ]
    expect(reorderRoutineUnit(items, 3, 1)).toBe(true)
    expect(items.map((e) => e.id)).toEqual(['a', 'b', 'd', 'c'])
    expect(Reflect.get(items[0], 'sg')).toBe('pair')
    expect(Reflect.get(items[1], 'sg')).toBe('pair')
    expect(Reflect.get(items[3], 'sg')).toBeUndefined()
  })
})
