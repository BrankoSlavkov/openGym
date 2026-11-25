import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createRoot, type Root } from 'react-dom/client'
import { useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { beginWorkout, logPastWorkoutSheet } from './sheets.tsx'
import { pickDate } from './components/DateField.test-util.ts'

// beginWorkout / beginBackfill snapshot S.workoutView onto s.active so the header ⋮ can
// re-lay-out the running session without touching the saved default.

const mounted: Root[] = []

function mountTopSheet() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return host
}
const button = (host: HTMLDivElement, text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)

describe('workout view is snapshot onto the active session', () => {
  beforeEach(() => {
    globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState((s) => ({ S: { ...s.S, active: null, routines: [], workouts: [], workoutView: 'cards' } }))
    document.body.innerHTML = ''
  })
  afterEach(() => {
    act(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })

  it('beginWorkout copies the current default onto s.active', () => {
    useStore.setState((s) => ({ S: { ...s.S, workoutView: 'focus' } }))
    act(() => beginWorkout(null, null))
    expect(requiredTestValue(useStore.getState().S.active).workoutView).toBe('focus')
  })

  it('beginWorkout falls back to cards when the default is unset', () => {
    useStore.setState((s) => {
      const S = { ...s.S }
      Reflect.deleteProperty(S, 'workoutView')
      return { S }
    })
    act(() => beginWorkout(null, null))
    expect(requiredTestValue(useStore.getState().S.active).workoutView).toBe('cards')
  })

  it('later changes to the default leave the running session alone', () => {
    act(() => beginWorkout(null, null))
    expect(requiredTestValue(useStore.getState().S.active).workoutView).toBe('cards')
    useStore.setState((s) => ({ S: { ...s.S, workoutView: 'list' } }))
    expect(requiredTestValue(useStore.getState().S.active).workoutView).toBe('cards')
  })

  it('a backfilled session snapshots it too', () => {
    useStore.setState((s) => ({ S: { ...s.S, workoutView: 'focus' } }))
    logPastWorkoutSheet()
    const host = mountTopSheet()
    pickDate(host.querySelector<HTMLInputElement>('[data-datefield]'), '2020-01-02')
    act(() => {
      requiredTestValue(button(host, 'Continue')).click()
    })
    expect(requiredTestValue(useStore.getState().S.active).workoutView).toBe('focus')
  })
})
