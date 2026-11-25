import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Swipe actions in the routine editor (v1.3.11): toward the start takes an exercise out, with an
// Undo, and there is nothing on the other side. The long press still reorders, and a row it has
// picked up does not swipe. The exercise's sheet keeps Remove, with the same Undo.
import React from 'react'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vite-plus/test'

const sheets = vi.hoisted(() => ({
  exConfigSheet: vi.fn(),
  exercisePicker: vi.fn(),
  glyphPicker: vi.fn(),
  confirmSheet: vi.fn(),
}))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), beacon: vi.fn(), appBase: () => '/' }))
vi.mock('../lib/sound.ts', () => ({
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
}))
vi.mock('../sheets.tsx', () => sheets)
vi.mock('../components/Media.tsx', () => ({ Thumb: ({ ex }: Parameters<typeof import('../components/Media.tsx').Thumb>[0]) => <span data-thumb={ex.id} /> }))
vi.mock('../components/BodyMap.tsx', () => ({ default: () => null }))

import RoutineEdit, { ROUTINE_LONG_PRESS_MS, removeRoutineExercise } from './RoutineEdit.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { closeOpenRow } from '../lib/use-swipe-row.ts'
import { interact, mountRoot, type TestRoot, type Container } from '../test-mount.ts'

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
const configured = (id: string, extra = {}) => ({ id, mode: 'reps', sets: 3, reps: 5, weight: 0, ...extra })
let root: TestRoot, host: HTMLElementTagNameMap['div'], widthSpy: Mock<() => number>

function mount(entries: { id: string; mode: string; sets: number; reps: number; weight: number }[], wc?: { swipeSets: boolean }|undefined) {
  const S = clone(DEF)
  S.routines = [{ id: 'r1', name: 'Swipe routine', emoji: 'dumbbell', prog: 'linear', ex: entries }]
  if (wc) S.wc = { ...S.wc, ...wc }
  useStore.setState({ S, user: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  void interact(() =>
    root.render(
      <TestRouter initialEntries={['/plan/r/r1']}>
        <RoutineEdit />
      </TestRouter>,
    ),
  )
}
const ex = () => useStore.getState().S.routines[0].ex
const swrows = () => [...host.querySelectorAll<HTMLElement>('.swrow')]
function pointer(target: { dispatchEvent: (arg0: Event) => void }, type: string, x: number, y = 300) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  for (const [key, value] of Object.entries({
    pointerId: 7,
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
    clientX: x,
    clientY: y,
  })) {
    Object.defineProperty(event, key, { configurable: true, value })
  }
  interact(() => {
    target.dispatchEvent(event)
  })
}
const click = (target: { dispatchEvent: (arg0: MouseEvent) => void }) =>
  interact(() => {
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
function swipe(target: HTMLElement|null, x0: number, x1: number) {
  pointer(requiredTestValue(target), 'pointerdown', x0)
  pointer(requiredTestValue(target), 'pointermove', (x0 + x1) / 2)
  pointer(requiredTestValue(target), 'pointermove', x1)
  pointer(requiredTestValue(target), 'pointerup', x1)
  click(requiredTestValue(target))
  void interact(() => vi.advanceTimersByTime(800))
}
const undo = () => interact(() => useUI.getState().runToastAction())

// happy-dom 20.12+ runs Element.animate on its own clock, which fake timers do not move, so the
// row's collapse never finished: end each animation on the faked clock instead.
const fakeAnimate = () =>
  vi.spyOn(Element.prototype, 'animate').mockImplementation(function (_, o) {
    const a = { onfinish: null as (() => void) | null, cancel: () => clearTimeout(t) }
    const t = setTimeout(() => a.onfinish?.(), Number(typeof o === 'number' ? o : o?.duration) || 0)
    return a as Animation
  })

beforeEach(() => {
  vi.useFakeTimers()
  fakeAnimate()
  Object.values(sheets).forEach((mock) => mock.mockReset())
  document.documentElement.dir = 'ltr'
  useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
  widthSpy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(360)
})
afterEach(() => {
  closeOpenRow(true)
  void interact(() => root.unmount())
  host.remove()
  widthSpy.mockRestore()
  vi.clearAllTimers()
  vi.useRealTimers()
  // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
  vi.mocked(Element.prototype.animate).mockRestore?.()
})

describe('swiping an exercise out of a routine', () => {
  it('is remove-only: one pane, out of reach while shut, and a swipe toward the end does nothing', () => {
    mount([configured('1001'), configured('1002')])
    expect(swrows()).toHaveLength(2)
    expect(host.querySelector<HTMLElement>('.swpane.cp')).toBeNull()
    const pane = swrows()[0].querySelector<HTMLElement>('.swpane.del')
    expect(requiredTestValue(pane).textContent).toBe('Remove')
    expect(requiredTestValue(pane).getAttribute('aria-hidden')).toBe('true')
    expect(requiredTestValue(requiredTestValue(pane).querySelector('button')).tabIndex).toBe(-1)
    swipe(swrows()[0].querySelector<HTMLElement>('.item'), 60, 330)
    expect(ex().map((e) => e.id)).toEqual(['1001', '1002'])
    expect(requiredTestValue(swrows()[0].querySelector<HTMLElement>('.swfront')).style.transform).toBe('')
  })

  it('a long swipe toward the start removes, and Undo brings back the superset link too', () => {
    const entries = [configured('1001', { sg: 'g1' }), configured('1002', { sg: 'g1' }), configured('1003')]
    mount(clone(entries))
    swipe(swrows()[1].querySelector<HTMLElement>('.item'), 330, 60)
    expect(ex().map((e) => e.id)).toEqual(['1001', '1003'])
    expect(ex()[0].sg).toBeUndefined() // a lone partner loses its link
    expect(useUI.getState().toastMsg).toMatch(/” left the routine\.$/)
    undo()
    expect(ex()).toEqual(entries)
  })

  it('Undo after another edit puts the exercise back at its old place', () => {
    mount([configured('1001'), configured('1002'), configured('1003')])
    interact(() => {
      removeRoutineExercise('r1', 1)
    })
    const pending = useUI.getState().toastAction
    interact(() =>
      useStore.getState().update((s) => {
        s.routines[0].ex.push(configured('1004'))
      }),
    )
    interact(() => requiredTestValue(pending).run())
    expect(ex().map((e) => e.id)).toEqual(['1001', '1002', '1003', '1004'])
  })

  it('the name is the keyboard’s button (no button inside a button), and the sheet’s Remove has the same Undo', () => {
    mount([configured('1001', { sg: 'g1' }), configured('1002', { sg: 'g1' })])
    // The row holds the superset link and the Move buttons, so it is no button itself: a screen
    // reader reads a button's insides as plain text (axe nested-interactive).
    for (const el of host.querySelectorAll<HTMLButtonElement>('.routine-list [role="button"], .routine-list button')) {
      expect(requiredTestValue(el.parentElement).closest('[role="button"], button')).toBeNull()
    }
    const item = swrows()[1].querySelector<HTMLElement>('.item')
    expect(requiredTestValue(item).hasAttribute('role')).toBe(false)
    expect(requiredTestValue(item).querySelector<HTMLButtonElement>('button.re-up')).toBeTruthy()
    const open = requiredTestValue(item).querySelector<HTMLButtonElement>('button.item-open')
    expect(requiredTestValue(open).type).toBe('button')
    click(requiredTestValue(open)) // Enter or Space on a <button> is this click
    expect(sheets.exConfigSheet).toHaveBeenCalledOnce()
    // a tap elsewhere on the row lands on the same button: its cover spans the row (.tap-main,
    // card dismiss pass), and the rail's buttons sit above it
    expect(requiredTestValue(open).classList.contains('tap-main')).toBe(true)
    expect(requiredTestValue(item).classList.contains('tap-host')).toBe(true)
    click(requiredTestValue(requiredTestValue(item).querySelector<HTMLButtonElement>('button.re-down')))
    expect(sheets.exConfigSheet).toHaveBeenCalledOnce()
    click(requiredTestValue(open))
    expect(sheets.exConfigSheet).toHaveBeenCalledTimes(2)
    const onDelete = sheets.exConfigSheet.mock.calls[0][3]
    void interact(() => onDelete())
    expect(ex().map((e) => e.id)).toEqual(['1001'])
    undo()
    expect(ex().map((e) => e.id)).toEqual(['1001', '1002'])
    click(requiredTestValue(swrows()[1].querySelector<HTMLButtonElement>('button.re-up'))) // its own job, no sheet
    expect(sheets.exConfigSheet).toHaveBeenCalledTimes(2)
  })

  it('a long press on the name picks the row up, and a row it has picked up does not swipe', () => {
    mount([configured('1001'), configured('1002')])
    const item = swrows()[0].querySelector<HTMLElement>('.item-open')
    pointer(requiredTestValue(item), 'pointerdown', 200)
    void interact(() => vi.advanceTimersByTime(ROUTINE_LONG_PRESS_MS))
    expect(host.querySelector<HTMLElement>('.is-dragging')).toBeTruthy()
    pointer(requiredTestValue(item), 'pointermove', 60)
    expect(swrows()[0].classList.contains('go-del')).toBe(false)
    pointer(requiredTestValue(item), 'pointerup', 60)
    void interact(() => vi.advanceTimersByTime(800))
    expect(ex().map((e) => e.id)).toEqual(['1001', '1002'])
  })

  it('is the plain row with the setting off', () => {
    mount([configured('1001')], { swipeSets: false })
    expect(swrows()).toHaveLength(0)
    expect(host.querySelectorAll<HTMLElement>('[data-routine-row] .item')).toHaveLength(1)
  })
})
