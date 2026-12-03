/** @jsxImportSource @solidjs/web */
// The callbacks the workout hands each exercise (the React screen's blockProps), shared by the
// Cards, List and Focus layouts. Bound to the entry's index; what depends on the session is a
// getter, so the block reads it again as the session changes, and every callback reads the
// session when it runs.
import { useStore } from '../../store/useStore.ts'
import { swapActiveWorkoutExercise, swapActiveWorkoutToBackup } from '../../components/sheets/solid-sheets-lazy.ts'
import { workoutCoachSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { createCoachGate } from '../../primitives/create-coach-gate.ts'
import { hasConsent } from '../../lib/coach.ts'
import { isOn } from '../../lib/modules.ts'
import { canMoveActiveWorkoutEntry } from '../../lib/active-workout-order.ts'
import type { BlockCallbacks } from '../workout-block-types.ts'
import { copyActiveSet } from './set-ops.ts'
import { hasOpenWorkSet } from './workout-screen-core.ts'
import type { WorkoutState } from './create-workout-state.solid.ts'
import type { WorkoutActions } from './create-workout-actions.solid.ts'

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
  const blockProps = (at: number | (() => number)): BlockCallbacks => {
    const idx = typeof at === 'function' ? at : () => at
    return {
      get editing() {
        return editing()
      },
      get busy() {
        return w.working()
      },
      onSwap: () => swapExercise(idx()),
      onSwapBackup: (id) => {
        bumpFocus()
        swapActiveWorkoutToBackup(idx(), id)
      },
      onMoveUp: () => act.moveUnitAt(idx(), -1, true),
      onMoveDown: () => act.moveUnitAt(idx(), 1, true),
      get canMoveUp() {
        return canMoveActiveWorkoutEntry(A(), idx(), -1)
      },
      get canMoveDown() {
        return canMoveActiveWorkoutEntry(A(), idx(), 1)
      },
      onRemoveExercise: () => act.remove().confirmRemoveExercise(idx()),
      onToggle: (i, onFocusProgress) => act.toggleAt(idx(), i, undefined, onFocusProgress),
      onToggleSide: (i, side, onFocusProgress) => act.toggleAt(idx(), i, side, onFocusProgress),
      onField: (i, f, v) => act.setField(idx(), i, f, v),
      onMutateSet: (i, fn) =>
        act.mutEntry(idx(), (entry) => {
          const row = entry.sets[i]
          if (row) entry.sets[i] = fn(row)
        }),
      onAddSet: () => act.edits().addSet(idx()),
      onRemoveSet: () => act.edits().removeSet(idx()),
      onAddWarmup: () => act.edits().addWarmup(idx()),
      get onKeepWarmups() {
        return act.routine().keepWarmupsFor(idx())
      },
      get onAskCoach() {
        return coachOk(idx()) ? () => workoutCoachSheet(idx()) : null
      },
      onRemoveSetAt: (i) => act.edits().removeSetAt(idx(), i),
      onCopySetAt: (i) => copyActiveSet(idx(), i),
      onStartTimed: (i, onFocusProgress) => act.startTimed(idx(), i, onFocusProgress),
      get onProgressionSettings() {
        return editing() ? null : () => act.openProgressionSettings(idx())
      },
      get onRest() {
        return editing() ? null : () => act.openExerciseRest(idx())
      },
      get onNoProg() {
        return act.routine().routineKeepsOut(A().entries[idx()])
          ? null
          : (on: boolean) => act.routine().setNoProg(idx(), on)
      },
      get routineUpdate() {
        return act.routine().routineUpdateFor(idx())
      },
    }
  }
  return { blockProps, swapExercise }
}
