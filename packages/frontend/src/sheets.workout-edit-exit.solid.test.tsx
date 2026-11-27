/** @jsxImportSource @solidjs/web */
import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// Closing the editor of a saved workout: a save prompt still open after the editor already
// closed (a route exit racing the first Save) must not offer to delete the workout it saved.
import { beforeAll, afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { loadSolidSheets } from './components/sheets/solid-sheets-lazy.ts'
import { useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { exitWorkoutEdit, saveWorkoutEdits } from './sheets.tsx'
import { setNav } from './lib/nav.ts'
import { EXDB } from './lib/exercises.ts'
import { editCompletedSession } from './lib/session-edit.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const mounted: TestRoot[] = []
const [A] = EXDB.filter((e) => e.bp !== 'cardio')
  .slice(0, 1)
  .map((e) => e.id)
const saved = () => ({
  id: 'w-old',
  d: '2026-09-10',
  start: 1,
  end: 2,
  name: 'Push',
  prs: [],
  entries: [{ id: A, target: { mode: 'reps', reps: 8 }, sets: [{ w: 45, r: 8, done: true }] }],
})

function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
const button = (host: HTMLDivElement, label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === label)


// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSolidSheets())
describe('closing the saved-workout editor', () => {
  let navigated: (string|number)[]
  beforeEach(() => {
    navigated = []
    setNav((to) => {
      navigated.push(to)
    })
    useUI.setState({ sheets: [], toastMsg: '' })
    useStore.setState((s) => ({ S: { ...s.S, workouts: [saved()], routines: [], active: null } }))
    useStore.getState().update((S) => {
      editCompletedSession(S, 'w-old')
      requiredTestValue(requiredTestValue(S.active).entries[0].sets)[0].w = 50
    })
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })

  it('a second ask while the prompt is open joins it: one prompt, one save, the latest way out', () => {
    exitWorkoutEdit()
    exitWorkoutEdit(() => navigated.push('/stats')) // the route exit that raced the X
    expect(useUI.getState().sheets.length).toBe(1)
    const host = renderTop()
    interact(() => {
      requiredTestValue(button(host, 'Save changes')).click()
    })
    expect(useStore.getState().S.active).toBeNull()
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.workouts[0].entries)[0].sets)[0].w).toBe(50)
    expect(useUI.getState().toastMsg).toBe('Workout updated')
    expect(useUI.getState().sheets.length).toBe(0)
    expect(useStore.getState().S.workouts).toHaveLength(1)
    expect(navigated).toEqual(['/stats'])
  })

  it('a stale prompt left open after the editor closed only leaves: no delete offer, no false toast', () => {
    exitWorkoutEdit()
    const stale = renderTop()
    // The editor closes some other way (a save from the bottom button) while the prompt is up.
    interact(() => {
      saveWorkoutEdits(() => navigated.push('/history'))
    })
    expect(useUI.getState().toastMsg).toBe('Workout updated')
    interact(() => {
      requiredTestValue(button(stale, 'Save changes')).click()
    })
    expect(useUI.getState().sheets.length).toBe(0)
    expect(useUI.getState().toastMsg).toBe('Workout updated')
    expect(useStore.getState().S.workouts).toHaveLength(1)
    expect(navigated).toEqual(['/history', '/history'])
  })

  it('after a prompt was answered, the next close asks afresh', () => {
    exitWorkoutEdit()
    const h = renderTop()
    interact(() => {
      requiredTestValue(button(h, 'Keep editing')).click()
    })
    expect(useUI.getState().sheets.length).toBe(0)
    exitWorkoutEdit()
    expect(useUI.getState().sheets.length).toBe(1)
  })

  it('with no editor open, closing and saving open nothing', () => {
    useStore.getState().discardHistoryEdit()
    exitWorkoutEdit()
    saveWorkoutEdits()
    expect(useUI.getState().sheets.length).toBe(0)
    expect(navigated).toEqual(['/history', '/history'])
  })
})
