/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// v1.3.11: "Add exercise" heads the routine's exercise list. Under the last exercise it had to be
// scrolled to on every long routine before anything could be added. Both ways of adding still
// work: "+" on a picker row adds at the routine's defaults, a tap opens the settings first.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'

const sheets = vi.hoisted(() => ({ exConfigSheet: vi.fn(), exercisePicker: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))
vi.mock('../components/sheets/shared/react-sheet-parts.ts', async (orig) => ({
  ...(await orig<object>()),
}))
vi.mock('../components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<object>()),
  exercisePicker: sheets.exercisePicker,
  exConfigSheet: sheets.exConfigSheet,
}))
vi.mock('./routine-edit/react-routine-parts.ts', async (orig) => ({ ...(await orig<object>()), BodyMap: () => null }))

import { DEF, useStore } from '../store/useStore.ts'
import { EXIDX } from '../lib/exercises.ts'
import { interact } from '../test-mount.ts'
import { drawRoutineEdit, removeRoutineEdit, type DrawnEditor } from './routine-edit/routine-edit.test-util.ts'

let drawn: DrawnEditor
const host = () => drawn.host

function mount(ex: { id: string; sets: number; mode: string; reps: number; weight: number }[]) {
  const S = structuredClone(DEF)
  S.routines = [{ id: 'r1', name: 'Push day', emoji: 'dumbbell', ex }]
  useStore.setState({ S, user: null })
  drawn = drawRoutineEdit()
}
const addButton = () =>
  [...host().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === 'Add exercise')
const stored = () => useStore.getState().S.routines[0].ex

beforeEach(() => {
  vi.clearAllMocks()
})
afterEach(() => {
  removeRoutineEdit(drawn)
})

describe('RoutineEdit — Add exercise at the top', () => {
  it('sits above the first exercise, with the list heading', () => {
    mount([
      { id: '0025', sets: 3, mode: 'reps', reps: 5, weight: 80 },
      { id: '0025', sets: 3, mode: 'reps', reps: 8, weight: 60 },
    ])
    const add = requiredTestValue(addButton())
    const firstRow = requiredTestValue(host().querySelector<HTMLElement>('[data-routine-row]'))
    expect(add.compareDocumentPosition(firstRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(requiredTestValue(requiredTestValue(add.closest('.routine-ex-h')).querySelector('h4')).textContent).toBe(
      'Exercises',
    )
    // and there is only the one
    expect(
      [...host().querySelectorAll<HTMLButtonElement>('button')].filter((b) => b.textContent.trim() === 'Add exercise')
        .length,
    ).toBe(1)
  })

  it('is there on an empty routine too', () => {
    mount([])
    expect(addButton()).toBeTruthy()
    expect(host().textContent).toContain('No exercises yet.')
  })

  it('adds at the defaults from "+", and through the settings from a tap', () => {
    mount([])
    interact(() => requiredTestValue(addButton()).click())
    const onPick = sheets.exercisePicker.mock.calls[0][0]
    const ex = EXIDX['0025']
    interact(() => onPick(ex, true))
    expect(stored().map((e) => e.id)).toEqual(['0025'])
    interact(() => onPick(ex, false))
    expect(sheets.exConfigSheet).toHaveBeenCalledOnce()
    const save = sheets.exConfigSheet.mock.calls[0][2]
    interact(() => save({ sets: 4, reps: 6, mode: 'reps', weight: 50 }))
    expect(stored()).toHaveLength(2)
    expect(stored()[1]).toMatchObject({ id: '0025', sets: 4, reps: 6 })
    // the list it was added to is drawn
    expect(host().querySelectorAll('[data-routine-row]')).toHaveLength(2)
  })
})
