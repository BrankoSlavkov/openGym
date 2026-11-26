/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The workout header ⋮ → Add routine: picking one appends its entries (with their rid), extends
// routineIds and re-derives the name (a custom one stays); one already in the session or with no
// exercises is disabled and tagged. (Was in sheets.combine-ui.test.tsx and lib/rename-workout.test.tsx.)
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { EXDB } from '../../lib/exercises.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { addRoutineToSessionSheet } from './AddRoutineToSession.solid.tsx'
import { mountTopSheet, unmountAll } from './top-sheet.test-util.ts'

const clone = (v: ProfileState): ProfileState => JSON.parse(JSON.stringify(v))
const ids = EXDB.filter((e) => e.bp !== 'cardio')
  .slice(0, 4)
  .map((e) => e.id)
const mounted: TestRoot[] = []
const rowFor = (host: HTMLDivElement, name: string) =>
  [...host.querySelectorAll<HTMLElement>('.item')].find((el) => el.querySelector('.tt')?.textContent === name)

const setup = (active: Partial<NonNullable<ProfileState['active']>> = {}) => {
  const S = clone(useStore.getState().S)
  S.routines = [
    { id: 'strength', name: 'Strength', emoji: '🏋️', prog: 'off', ex: [{ id: ids[0], sets: 3, reps: 5, weight: 60 }] },
    {
      id: 'core',
      name: 'Core',
      emoji: '🧘',
      prog: 'off',
      ex: [
        { id: ids[1], sets: 3, reps: 12, weight: 0 },
        { id: ids[2], sets: 3, reps: 10, weight: 0 },
      ],
    },
    { id: 'empty', name: 'Empty', emoji: '📝', ex: [] },
  ]
  S.workouts = []
  S.active = {
    id: 'a',
    d: '2026-09-06',
    start: 1,
    routineIds: ['strength'],
    name: 'Strength',
    cur: 0,
    entries: [{ id: ids[0], rid: 'strength', target: {}, sets: [{ w: 60, r: 5, done: true }] }],
    workoutView: 'cards',
    ...active,
  }
  useStore.setState({ S, user: null })
}
const open = () => {
  addRoutineToSessionSheet()
  return mountTopSheet(mounted)
}

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  document.body.innerHTML = ''
})
afterEach(() => unmountAll(mounted))

describe('Add routine mid-session sheet', () => {
  it('appends the picked routine’s entries with rid, updates routineIds + name, toasts', () => {
    setup()
    const host = open()
    interact(() => rowFor(host, 'Core')!.click())
    const a = useStore.getState().S.active!
    expect(a.routineIds).toEqual(['strength', 'core'])
    expect(a.name).toBe('Strength + Core')
    expect(a.entries.map((e) => e.rid)).toEqual(['strength', 'core', 'core'])
    expect(a.cur).toBe(0) // current unit is left where it was
    expect(useUI.getState().toastMsg).toContain('Core added')
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('disables a routine already in the session and one with no exercises', () => {
    setup()
    const host = open()
    expect(rowFor(host, 'Strength')!.className).toContain('disabled')
    expect(rowFor(host, 'Strength')!.getAttribute('aria-disabled')).toBe('true')
    expect(rowFor(host, 'Strength')!.getAttribute('role')).toBeNull()
    expect(rowFor(host, 'Strength')!.textContent).toContain('already added')
    expect(rowFor(host, 'Empty')!.className).toContain('disabled')
    expect(rowFor(host, 'Empty')!.textContent).toContain('no exercises')
    expect(rowFor(host, 'Core')!.getAttribute('role')).toBe('button')
    interact(() => rowFor(host, 'Strength')!.click())
    expect(useStore.getState().S.active!.routineIds).toEqual(['strength'])
  })

  it('preserves a custom renamed title when another routine is added to the session', () => {
    setup({ name: 'My Special Workout', customName: true })
    const host = open()
    interact(() => rowFor(host, 'Core')!.click())
    const a = useStore.getState().S.active!
    expect(a.name).toBe('My Special Workout')
    expect(a.routineIds).toContain('core')
  })

  it('opens nothing without a workout in progress', () => {
    setup()
    useStore.setState((s) => ({ S: { ...s.S, active: null } }))
    addRoutineToSessionSheet()
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})
