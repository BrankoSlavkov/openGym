import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// #282: a single routine goes to paper from its editor — the browser's print dialog on the web,
// the native print flow in the app.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))
vi.mock('../sheets.tsx', () => ({
  exConfigSheet: vi.fn(),
  exercisePicker: vi.fn(),
  glyphPicker: vi.fn(),
  confirmSheet: vi.fn(),
  printPlanSheet: vi.fn(),
}))
vi.mock('../components/Media.tsx', () => ({ Thumb: () => null }))
vi.mock('../components/BodyMap.tsx', () => ({ default: () => null }))

import RoutineEdit from './RoutineEdit.tsx'
import { DEF, useStore } from '../store/useStore.ts'
import { printPlanSheet } from '../sheets.tsx'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
let root: import('react-dom/client').Root, host: HTMLElementTagNameMap['div']

function mount(ex: { id: string; sets: number; mode: string; reps: number; weight: number }[], name = 'Push day') {
  const S = JSON.parse(JSON.stringify(DEF))
  S.routines = [{ id: 'r1', name, emoji: 'dumbbell', ex }]
  useStore.setState({ S, user: { id: 'u1', name: 'Ana' } })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() =>
    root.render(
      <TestRouter initialEntries={['/plan/r/r1']}>
        <RoutineEdit />
      </TestRouter>,
    ),
  )
}
const printButton = () =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === 'Print / Save as PDF')

beforeEach(() => {
  vi.clearAllMocks()
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

// The print itself (the browser's dialog, with or without pictures) is the
// print sheet's: components/PrintPlanSheet.test.jsx, lib/plan-print.test.js printPlan.
describe('RoutineEdit — print this routine (#282)', () => {
  it('opens the print step for this routine alone, named after it', () => {
    mount([{ id: '0025', sets: 3, mode: 'reps', reps: 5, weight: 80 }])
    void act(() => requiredTestValue(printButton()).click())
    expect(printPlanSheet).toHaveBeenCalledOnce()
    expect(printPlanSheet).toHaveBeenCalledWith({ routineId: 'r1', name: 'Push day' })
  })

  it('has nothing to print for an empty routine', () => {
    mount([])
    expect(requiredTestValue(printButton()).disabled).toBe(true)
  })
})
