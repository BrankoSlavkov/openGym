import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Plan → Routine from a past workout (#1010): an imported history, or training without routines,
// turns into a routine from the list of what you did.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { EXDB } from '../lib/exercises.ts'
import { routineFromWorkoutSheet } from './RoutineFromWorkout.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mounted: TestRoot[] = []
function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return host
}
const workout = (id: string, name: string, d: string) => ({
  id,
  name,
  d,
  entries: [
    {
      id: EXDB[0].id,
      sets: [
        { w: 60, r: 8, done: true },
        { w: 60, r: 8, done: true },
      ],
    },
  ],
})

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({
    S: {
      ...structuredClone(DEF),
      routines: [],
      workouts: [
        workout('a', 'Push day', '2026-10-01'),
        workout('b', 'Push day', '2026-10-08'),
        workout('c', 'Legs', '2026-10-03'),
      ],
    },
    user: null,
  })
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })
  document.body.innerHTML = ''
})

describe('routine from a past workout', () => {
  it('lists each workout name once and saves the picked one as a routine', () => {
    const onSaved = vi.fn()
    routineFromWorkoutSheet(onSaved)
    const host = renderTop()
    const rows = [...host.querySelectorAll<HTMLElement>('.rfw-list .item')]
    expect(rows.map((r) => $(r, '.tt').textContent)).toEqual(['Push day', 'Legs'])
    expect(requiredTestValue(rows[0].querySelector<HTMLElement>('.ss')).textContent).toContain('1 exercise')
    void interact(() => rows[0].click())
    const S = useStore.getState().S
    expect(S.routines).toHaveLength(1)
    expect(S.routines[0]).toMatchObject({ name: 'Push day' })
    expect(S.routines[0].ex.map((e) => e.id)).toEqual([EXDB[0].id])
    expect(S.workouts).toHaveLength(3)
    expect(onSaved).toHaveBeenCalledWith(S.routines[0].id)
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(useUI.getState().toastMsg).toBe('Saved as a routine. Your workout stays as it was.')
  })

  it('says so when there is nothing to start from', () => {
    useStore.setState((s) => ({ S: { ...s.S, workouts: [] } }))
    routineFromWorkoutSheet()
    expect(renderTop().textContent).toContain('Nothing logged yet.')
  })
})
