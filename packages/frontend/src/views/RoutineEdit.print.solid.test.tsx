/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// #282: a single routine goes to paper from its editor — the browser's print dialog on the web,
// the native print flow in the app.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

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

import { DEF, useStore } from '../store/useStore.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { requiredTestValue } from '../test-required.ts'
import { drawRoutineEdit } from './routine-edit/routine-edit.test-util.ts'

let root: TestRoot, host: HTMLElementTagNameMap['div']

function mount(ex: { id: string; sets: number; mode: string; reps: number; weight: number }[], name = 'Push day') {
  const S = JSON.parse(JSON.stringify(DEF))
  S.routines = [{ id: 'r1', name, emoji: 'dumbbell', ex }]
  useStore.setState({ S, user: { id: 'u1', name: 'Ana' } })
  ;({ host, root } = drawRoutineEdit())
}
const printButton = () =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === 'Print / Save as PDF')

beforeEach(() => {
  vi.clearAllMocks()
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

// The print itself (the browser's dialog, with or without pictures) is the
// print sheet's: components/PrintPlanSheet.solid.test.tsx, lib/plan-print.test.js printPlan.
describe('RoutineEdit — print this routine (#282)', () => {
  it('opens the print step for this routine alone, named after it', () => {
    mount([{ id: '0025', sets: 3, mode: 'reps', reps: 5, weight: 80 }])
    interact(() => requiredTestValue(printButton()).click())
    expect(sheets.printPlanSheet).toHaveBeenCalledOnce()
    expect(sheets.printPlanSheet).toHaveBeenCalledWith({ routineId: 'r1', name: 'Push day' })
  })

  it('has nothing to print for an empty routine', () => {
    mount([])
    expect(requiredTestValue(printButton()).disabled).toBe(true)
  })
})
