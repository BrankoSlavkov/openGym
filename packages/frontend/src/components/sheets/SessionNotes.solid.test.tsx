/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The session note and the workout's title, written during the workout. The session note shipped
// with a hole in it: buildCompletedWorkout read `active.note` and nothing in the app ever wrote it.
// (Was lib/session-note.test.tsx, first case, and lib/rename-workout.test.tsx.)
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import type { SetRow, WorkoutEntry } from '../../lib/domain-types.ts'
import { buildCompletedWorkout } from '../../lib/finish-workout.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { renameWorkoutSheet, sessionNoteSheet } from './SessionNotes.solid.tsx'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './top-sheet.test-util.ts'

const mounted: TestRoot[] = []
const withActive = (name: string, entries: WorkoutEntry[] = []) =>
  useStore.setState((s) => ({ S: { ...s.S, active: { id: 'w1', d: '2026-08-25', start: 1, name, entries } } }))

beforeEach(() => {
  useUI.setState({ sheets: [] })
  document.body.innerHTML = ''
})
afterEach(() => unmountAll(mounted))

describe('session note', () => {
  it('can be written during the workout and survives finishing', () => {
    withActive('Push', [{ id: 'bench', sets: [] as SetRow[] }])
    sessionNoteSheet()
    const host = mountTopSheet(mounted)
    interact(() => typeInto(host.querySelector('textarea'), 'slept badly, still hit it'))
    interact(() => buttonIn(host, 'Save')!.click())

    const A = useStore.getState().S.active!
    expect(A.note).toBe('slept badly, still hit it')
    // The path buildCompletedWorkout already had a test for is now actually reachable.
    expect(buildCompletedWorkout(A, { end: 2 }).note).toBe('slept badly, still hit it')
  })
  // Kept when the history sheet is dismissed: lib/session-note.test.tsx (the workout detail sheet).
})

describe('rename workout', () => {
  it('renames an active workout and disables save on empty input', () => {
    withActive('Leg Day')
    renameWorkoutSheet()
    const host = mountTopSheet(mounted)
    const input = host.querySelector('input')!
    const saveBtn = buttonIn(host, 'Save')!

    expect(input.value).toBe('Leg Day')
    expect(saveBtn.disabled).toBe(false)
    // Blank whitespace
    interact(() => typeInto(input, '   '))
    expect(saveBtn.disabled).toBe(true)
    // A new title, saved
    interact(() => typeInto(input, 'Heavy Squats & Core'))
    expect(saveBtn.disabled).toBe(false)
    interact(() => saveBtn.click())

    const active = useStore.getState().S.active!
    expect(active.name).toBe('Heavy Squats & Core')
    expect(active.customName).toBe(true)
    // Survives completion
    expect(buildCompletedWorkout(active, { end: 2 }).name).toBe('Heavy Squats & Core')
  })

  it('submits on Enter key press', () => {
    withActive('Upper A')
    renameWorkoutSheet()
    const host = mountTopSheet(mounted)
    const input = host.querySelector('input')!
    interact(() => typeInto(input, 'Upper Power'))
    interact(() => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))

    const active = useStore.getState().S.active!
    expect(active.name).toBe('Upper Power')
    expect(active.customName).toBe(true)
  })
  // A custom title kept when a routine is added: components/sheets/AddRoutineToSession.solid.test.tsx.
})
