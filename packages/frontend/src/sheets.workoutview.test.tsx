import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { beginWorkout } from './sheets.tsx'
import { interact } from './test-mount.ts'

// beginWorkout / beginBackfill snapshot S.workoutView onto s.active so the header ⋮ can
// re-lay-out the running session without touching the saved default.

describe('workout view is snapshot onto the active session', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState((s) => ({ S: { ...s.S, active: null, routines: [], workouts: [], workoutView: 'cards' } }))
    document.body.innerHTML = ''
  })

  it('beginWorkout copies the current default onto s.active', () => {
    useStore.setState((s) => ({ S: { ...s.S, workoutView: 'focus' } }))
    interact(() => beginWorkout(null, null))
    expect(requiredTestValue(useStore.getState().S.active).workoutView).toBe('focus')
  })

  it('beginWorkout falls back to cards when the default is unset', () => {
    useStore.setState((s) => {
      const S = { ...s.S }
      Reflect.deleteProperty(S, 'workoutView')
      return { S }
    })
    interact(() => beginWorkout(null, null))
    expect(requiredTestValue(useStore.getState().S.active).workoutView).toBe('cards')
  })

  it('later changes to the default leave the running session alone', () => {
    interact(() => beginWorkout(null, null))
    expect(requiredTestValue(useStore.getState().S.active).workoutView).toBe('cards')
    useStore.setState((s) => ({ S: { ...s.S, workoutView: 'list' } }))
    expect(requiredTestValue(useStore.getState().S.active).workoutView).toBe('cards')
  })

  // A backfilled session snapshots it too: components/sheets/LogPastWorkout.solid.test.tsx.
})
