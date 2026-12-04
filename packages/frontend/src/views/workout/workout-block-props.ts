// The callbacks the workout hands each exercise (the React screen's blockProps), shared by the
// Cards, List and Focus layouts. Every prop is a getter, so the block reads it again as the session
// changes; a callback binds the entry's index when it is read and reads the session when it runs.
import { useStore } from '../../store/useStore.ts'
import { swapActiveWorkoutExercise, swapActiveWorkoutToBackup } from '../../components/sheets/sheets-lazy.ts'
import { workoutCoachSheet } from '../../components/sheets/sheets-lazy.ts'
import { createCoachGate } from '../../primitives/create-coach-gate.ts'
import { hasConsent } from '../../lib/coach.ts'
import { isOn } from '../../lib/modules.ts'
import { canMoveActiveWorkoutEntry } from '../../lib/active-workout-order.ts'
import type { BlockCallbacks } from '../workout-block-types.ts'
import { copyActiveSet } from './set-ops.ts'
import { hasOpenWorkSet } from './workout-screen-core.ts'
import type { WorkoutState } from './create-workout-state.ts'
import type { WorkoutActions } from './create-workout-actions.ts'

export function createBlockProps(w: WorkoutState, act: WorkoutActions) {
  const { A, editing } = w
  // Whether "Ask the Coach" is on the exercise menu (lib/coach-gate.ts).
  const gate = createCoachGate({
    config: useStore.select((s) => s.config),
    user: useStore.select((s) => s.user),
    ready: useStore.select((s) => s.ready),
    coachOn: useStore.select((s) => isOn(s.S, 'coach')),
    refreshConfig: () => useStore.getState().refreshConfig?.(),
  })
  // Only with the Coach set up and agreed to, live (not a past workout), and something left to do.
  const coachOk = (idx: number) =>
    gate.ok() && hasConsent(w.S()) && !editing() && hasOpenWorkSet(A().entries[idx]?.sets)
  const bumpFocus = () => {
    if (w.focusMode()) w.focusPointerEpoch.current++
  }
  const swapExercise = (idx: number) => {
    bumpFocus()
    // The Coach, for a machine that's taken (#1003): the same door as the ⋯ menu's Ask the Coach.
    if (coachOk(idx)) swapActiveWorkoutExercise(idx, { askCoach: () => workoutCoachSheet(idx, 'busy') })
    else swapActiveWorkoutExercise(idx)
  }
  // What a callback does, for the exercise at x. blockProps hands each one out as a getter that
  // binds the index it is read at: the block reads them in its context memo, so the current card
  // gets new ones as `cur` moves, while a sheet opened earlier (an effort picker, a set or exercise
  // menu) keeps the exercise it was opened on, as the React screen's per-render closures did.
  const actions = (x: number) => ({
    onSwap: () => swapExercise(x),
    onSwapBackup: (id: string) => {
      bumpFocus()
      swapActiveWorkoutToBackup(x, id)
    },
    onMoveUp: () => act.moveUnitAt(x, -1, true),
    onMoveDown: () => act.moveUnitAt(x, 1, true),
    onRemoveExercise: () => act.remove().confirmRemoveExercise(x),
    onToggle: ((i, onFocusProgress) => act.toggleAt(x, i, undefined, onFocusProgress)) as BlockCallbacks['onToggle'],
    onToggleSide: ((i, side, onFocusProgress) =>
      act.toggleAt(x, i, side, onFocusProgress)) as BlockCallbacks['onToggleSide'],
    onField: ((i, f, v) => act.setField(x, i, f, v)) as BlockCallbacks['onField'],
    onMutateSet: ((i, fn) =>
      act.mutEntry(x, (entry) => {
        const row = entry.sets[i]
        if (row) entry.sets[i] = fn(row)
      })) as BlockCallbacks['onMutateSet'],
    onAddSet: () => act.edits().addSet(x),
    onRemoveSet: () => act.edits().removeSet(x),
    onAddWarmup: () => act.edits().addWarmup(x),
    onRemoveSetAt: ((i) => act.edits().removeSetAt(x, i)) as BlockCallbacks['onRemoveSetAt'],
    onCopySetAt: ((i) => copyActiveSet(x, i)) as BlockCallbacks['onCopySetAt'],
    onStartTimed: ((i, onFocusProgress) => act.startTimed(x, i, onFocusProgress)) as BlockCallbacks['onStartTimed'],
  })
  type Actions = ReturnType<typeof actions>
  const blockProps = (at: number | (() => number)): BlockCallbacks => {
    const idx = typeof at === 'function' ? at : () => at
    let boundAt: number
    let boundActions: Actions
    const actionsAt = () => {
      const x = idx()
      if (!boundActions || x !== boundAt) {
        boundAt = x
        boundActions = actions(x)
      }
      return boundActions
    }
    const props = {
      get editing() {
        return editing()
      },
      get busy() {
        return w.working()
      },
      get canMoveUp() {
        return canMoveActiveWorkoutEntry(A(), idx(), -1)
      },
      get canMoveDown() {
        return canMoveActiveWorkoutEntry(A(), idx(), 1)
      },
      get onKeepWarmups() {
        return act.routine().keepWarmupsFor(idx())
      },
      get onAskCoach() {
        const x = idx()
        return coachOk(x) ? () => workoutCoachSheet(x) : null
      },
      get onProgressionSettings() {
        const x = idx()
        return editing() ? null : () => act.openProgressionSettings(x)
      },
      get onRest() {
        const x = idx()
        return editing() ? null : () => act.openExerciseRest(x)
      },
      get onNoProg() {
        const x = idx()
        return act.routine().routineKeepsOut(A().entries[x]) ? null : (on: boolean) => act.routine().setNoProg(x, on)
      },
      get routineUpdate() {
        return act.routine().routineUpdateFor(idx())
      },
    } as BlockCallbacks
    for (const key of Object.keys(actions(0)) as (keyof Actions)[]) {
      Object.defineProperty(props, key, { enumerable: true, get: () => actionsAt()[key] })
    }
    return props
  }
  return { blockProps, swapExercise }
}
