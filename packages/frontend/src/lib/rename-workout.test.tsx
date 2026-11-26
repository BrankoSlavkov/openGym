import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import { describe, expect, it, beforeEach, afterEach } from 'vite-plus/test'
import React from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { renameWorkoutSheet } from '../sheets.tsx'
import { buildCompletedWorkout } from './finish-workout.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mounted: TestRoot[] = []
function render(open: () => unknown) {
  open()
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return host
}

const type = (el: HTMLInputElement|null, value: string) => {
  requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set).call(el, value)
  requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
}

const unmountAll = () =>
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })

describe('rename workout', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [] })
    document.body.innerHTML = ''
  })
  afterEach(unmountAll)

  it('renames an active workout and disables save on empty input', () => {
    useStore.setState((s) => ({
      S: {
        ...s.S,
        active: { id: 'w1', d: '2026-08-25', start: 1, name: 'Leg Day', entries: [] as import('./domain-types.ts').WorkoutEntry[] },
      },
    }))

    const host = render(() => renameWorkoutSheet())
    const input = host.querySelector('input')
    const saveBtn = [...host.querySelectorAll('button')].find((b) => /save/i.test(b.textContent))

    expect(requiredTestValue(input).value).toBe('Leg Day')
    expect(requiredTestValue(saveBtn).disabled).toBe(false)

    // Type blank whitespace
    interact(() => {
      type(input, '   ')
    })
    expect(requiredTestValue(saveBtn).disabled).toBe(true)

    // Type a new title and save
    interact(() => {
      type(input, 'Heavy Squats & Core')
    })
    expect(requiredTestValue(saveBtn).disabled).toBe(false)
    interact(() => {
      requiredTestValue(saveBtn).click()
    })

    const active = useStore.getState().S.active
    expect(requiredTestValue(active).name).toBe('Heavy Squats & Core')
    expect(requiredTestValue(active).customName).toBe(true)

    // Survives completion
    const completed = buildCompletedWorkout(requiredTestValue(active), { end: 2 })
    expect(completed.name).toBe('Heavy Squats & Core')
  })

  it('submits on Enter key press', () => {
    useStore.setState((s) => ({
      S: {
        ...s.S,
        active: { id: 'w1', d: '2026-08-25', start: 1, name: 'Upper A', entries: [] as import('./domain-types.ts').WorkoutEntry[] },
      },
    }))

    const host = render(() => renameWorkoutSheet())
    const input = host.querySelector('input')

    interact(() => {
      type(input, 'Upper Power')
    })
    interact(() => {
      requiredTestValue(input).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })

    const active = useStore.getState().S.active
    expect(requiredTestValue(active).name).toBe('Upper Power')
    expect(requiredTestValue(active).customName).toBe(true)
  })
  // A custom title kept when a routine is added: components/sheets/AddRoutineToSession.solid.test.tsx.
})
