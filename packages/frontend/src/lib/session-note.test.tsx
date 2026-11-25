import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The session note shipped with a hole in it: buildCompletedWorkout read `active.note` and
// nothing in the app ever wrote it, so the only way to get one was after the fact — and that
// path threw the text away unless you happened to tab out of the field first.
import { describe, expect, it, beforeEach, afterEach } from 'vite-plus/test'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { useStore } from '../store/useStore.ts'
import { useUI, type SheetHandle } from '../store/useUI.ts'
import { sessionNoteSheet, workoutDetailSheet } from '../sheets.tsx'
import { buildCompletedWorkout } from './finish-workout.ts'

const mounted: Root[] = []
function render(open: { (): SheetHandle; (): void }) {
  open()
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return host
}
const type = (el: HTMLTextAreaElement|null, value: string) => {
  requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set).call(el, value)
  requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
}
const unmountAll = () =>
  act(() => {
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

describe('session note', () => {
  beforeEach(() => {
    globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
    useUI.setState({ sheets: [] })
    document.body.innerHTML = ''
  })
  afterEach(unmountAll)

  it('can be written during the workout and survives finishing', () => {
    useStore.setState((s) => ({
      S: {
        ...s.S,
        active: { id: 'w1', d: '2026-08-25', start: 1, name: 'Push', entries: [{ id: 'bench', sets: [] as import('./domain-types.ts').SetRow[] }] },
      },
    }))
    const host = render(() => sessionNoteSheet())
    act(() => {
      type(host.querySelector('textarea'), 'slept badly, still hit it')
    })
    act(() => {
      ;requiredTestValue([...host.querySelectorAll('button')].find((b) => /save/i.test(b.textContent))).click()
    })

    const A = useStore.getState().S.active
    expect(requiredTestValue(A).note).toBe('slept badly, still hit it')
    // The path buildCompletedWorkout already had a test for is now actually reachable.
    expect(buildCompletedWorkout(requiredTestValue(A), { end: 2 }).note).toBe('slept badly, still hit it')
  })

  it('is kept when the history sheet is dismissed without blurring the field', () => {
    useStore.setState((s) => ({ S: { ...s.S, workouts: [workout()] } }))
    const host = render(() => workoutDetailSheet(useStore.getState().S.workouts[0]))
    act(() => {
      type(host.querySelector('textarea'), 'good session')
    })
    // Escape / Android back / swipe all unmount without a blur.
    unmountAll()
    expect(useStore.getState().S.workouts[0].note).toBe('good session')
  })

  it('clearing it removes the note rather than storing an empty string', () => {
    useStore.setState((s) => ({ S: { ...s.S, workouts: [{ ...workout(), note: 'old' }] } }))
    const host = render(() => workoutDetailSheet(useStore.getState().S.workouts[0]))
    act(() => {
      type(host.querySelector('textarea'), '   ')
    })
    unmountAll()
    expect(useStore.getState().S.workouts[0].note).toBeUndefined()
  })
})
