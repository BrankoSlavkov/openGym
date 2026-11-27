/** @jsxImportSource @solidjs/web */
import { sheetNode } from '../components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The session note shipped with a hole in it: buildCompletedWorkout read `active.note` and
// nothing in the app ever wrote it, so the only way to get one was after the fact — and that
// path threw the text away unless you happened to tab out of the field first.
import { beforeAll, describe, expect, it, beforeEach, afterEach } from 'vite-plus/test'
import { loadSolidSheets } from '../components/sheets/solid-sheets-lazy.ts'
import { useStore } from '../store/useStore.ts'
import { useUI, type SheetHandle } from '../store/useUI.ts'
import { workoutDetailSheet } from '../sheets.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mounted: TestRoot[] = []
function render(open: { (): SheetHandle; (): void }) {
  open()
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() =>
    root.render(sheetNode(requiredTestValue(sheet))),
  )
  return host
}
const type = (el: HTMLTextAreaElement | null, value: string) => {
  requiredTestValue(
    requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set,
  ).call(el, value)
  requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
}
const unmountAll = () =>
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })

const workout = () => ({
  id: 'w1',
  d: '2026-08-25',
  start: 1,
  end: 2,
  name: 'Push',
  vol: 100,
  entries: [{ id: 'bench', sets: [{ w: 100, r: 5, done: true }] }],
  prs: [],
})


// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSolidSheets())
describe('session note', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [] })
    document.body.innerHTML = ''
  })
  afterEach(unmountAll)

  // Written during the workout: components/sheets/SessionNotes.solid.test.tsx.

  it('is kept when the history sheet is dismissed without blurring the field', () => {
    useStore.setState((s) => ({ S: { ...s.S, workouts: [workout()] } }))
    const host = render(() => workoutDetailSheet(useStore.getState().S.workouts[0]))
    interact(() => {
      type(host.querySelector('textarea'), 'good session')
    })
    // Escape / Android back / swipe all unmount without a blur.
    unmountAll()
    expect(useStore.getState().S.workouts[0].note).toBe('good session')
  })

  it('clearing it removes the note rather than storing an empty string', () => {
    useStore.setState((s) => ({ S: { ...s.S, workouts: [{ ...workout(), note: 'old' }] } }))
    const host = render(() => workoutDetailSheet(useStore.getState().S.workouts[0]))
    interact(() => {
      type(host.querySelector('textarea'), '   ')
    })
    unmountAll()
    expect(useStore.getState().S.workouts[0].note).toBeUndefined()
  })
})
