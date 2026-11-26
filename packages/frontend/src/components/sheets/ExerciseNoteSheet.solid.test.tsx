/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The exercise note sheet through the real sheet stack: a save is driven, so the wiring is checked
// and not just the shape of the module. (Was lib/notes-render.test.tsx.)
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import type { SetRow } from '../../lib/domain-types.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { exerciseNoteSheet } from './ExerciseNoteSheet.solid.tsx'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './top-sheet.test-util.ts'

const activeWith = (entry: { id: string; sets: SetRow[]; note?: string; notePin?: boolean }) => ({
  id: 'w1',
  d: '2026-08-25',
  start: 1,
  routineId: 'r1',
  name: 'Push',
  entries: [entry],
})

// Roots have to be torn down between tests: the sheet reads the store, so a root left mounted
// reacts to the next test's setState.
const mounted: TestRoot[] = []
function renderSheet() {
  exerciseNoteSheet(0)
  return mountTopSheet(mounted)
}

describe('exercise note sheet', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [] })
    useStore.setState((s) => ({ S: { ...s.S, exNotes: {}, active: activeWith({ id: 'bench', sets: [] }) } }))
    document.body.innerHTML = ''
  })
  afterEach(() => unmountAll(mounted))

  it('renders the session note, the pin and the standing note', () => {
    const host = renderSheet()
    expect(host.querySelectorAll('textarea')).toHaveLength(2)
    // The pin cannot be set on an empty note: it would pin nothing.
    expect(host.querySelector<HTMLButtonElement>('[role="switch"]')!.disabled).toBe(true)
  })

  it('saves the session note with its pin and the standing note separately', () => {
    const host = renderSheet()
    const [today, always] = host.querySelectorAll('textarea')
    interact(() => {
      typeInto(today, 'shoulder twinged')
      typeInto(always, 'seat at 4')
    })
    interact(() => host.querySelector<HTMLButtonElement>('[role="switch"]')!.click())
    interact(() => buttonIn(host, 'Save')!.click())

    const S = useStore.getState().S
    expect(S.active!.entries[0].note).toBe('shoulder twinged')
    expect(S.active!.entries[0].notePin).toBe(true)
    // The standing note belongs to the exercise, not to today's entry.
    expect(S.exNotes.bench).toBe('seat at 4')
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('clearing the session note drops the pin with it', () => {
    useStore.setState((s) => ({
      S: { ...s.S, active: activeWith({ id: 'bench', sets: [], note: 'old', notePin: true }) },
    }))
    const host = renderSheet()
    const [today] = host.querySelectorAll('textarea')
    expect(today.value).toBe('old')
    interact(() => typeInto(today, ''))
    interact(() => buttonIn(host, 'Save')!.click())
    const e = useStore.getState().S.active!.entries[0]
    expect(e.note).toBeUndefined()
    expect(e.notePin).toBeUndefined()
  })

  it('closes when its entry goes away under it', () => {
    renderSheet()
    interact(() => useStore.setState((s) => ({ S: { ...s.S, active: null } })))
    expect(useUI.getState().sheets).toHaveLength(0)
  })
  // A note on one set: components/sheets/SetNoteSheet.solid.test.tsx.
})
