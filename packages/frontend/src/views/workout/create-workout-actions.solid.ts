/** @jsxImportSource @solidjs/web */
// What the running workout screen does (ActiveWorkout.solid.tsx): the workout's plain functions
// (workout-edits.ts, set-toggle.ts, workout-nav.ts...) built over the session as it is, one memo
// each, and the last of E2's primitives in their order: timed holds, reveal, keys, heartbeat. The
// React screen rebuilt those functions every render and handed them on; here every callback reads
// the memo when it runs, so it always sees the session of the moment.
import { createMemo } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { nav } from '../../lib/nav.ts'
import type { FocusProgress, LiveEntry, SetNumField, Side } from '../workout-block-types.ts'
import { setToggles } from './set-toggle.ts'
import { removeExerciseActions } from './remove-exercise.solid.ts'
import { progressionSettings } from './progression-settings.ts'
import { exerciseRestMenu } from './exercise-rest-menu.ts'
import { workoutMenu } from './workout-menu.ts'
import { addExerciseActions } from './add-exercise.ts'
import { workoutNav } from './workout-nav.ts'
import { routineActions } from './routine-actions.ts'
import { workoutEdits } from './workout-edits.ts'
import { box } from './box.ts'
import type { WorkoutState } from './create-workout-state.solid.ts'
import { createTimedHolds } from './createTimedHolds.solid.ts'
import { createRevealCur } from './createRevealCur.solid.ts'
import { createWorkoutKeys } from './createWorkoutKeys.solid.ts'
import { createPresenceHeartbeat } from './createPresenceHeartbeat.solid.ts'

export function createWorkoutActions(w: WorkoutState) {
  const { A, S, update, editing, focusPointerEpoch, progressHighWater } = w
  const edits = createMemo(() =>
    workoutEdits({
      A: A(),
      S: S(),
      update,
      editing: editing(),
      focusMode: w.focusMode(),
      focusPointerEpoch,
      progressHighWater,
      lastCur: w.lastCur,
    }),
  )
  const routine = createMemo(() => routineActions({ A: A(), S: S(), update, editing: editing() }))
  const navs = createMemo(() =>
    workoutNav({
      update,
      skipDone: w.skipDone(),
      workoutView: w.workoutView(),
      listMode: w.listMode(),
      collapseOn: w.collapseOn(),
    }),
  )
  const adds = createMemo(() =>
    addExerciseActions({ A: A(), S: S(), update, focusMode: w.focusMode(), focusPointerEpoch, progressHighWater }),
  )
  const addExercise = () => adds().addExercise()
  const menu = createMemo(() =>
    workoutMenu({
      A: A(),
      S: S(),
      update,
      nav,
      stopRest: () => useUI.getState().stopRest(),
      stopWork: () => useUI.getState().stopWork(),
      editing: editing(),
      paused: w.paused(),
      workoutView: w.workoutView(),
      LAYOUT_LABEL: navs().LAYOUT_LABEL,
      markAllDone: () => adds().markAllDone(),
      addExercise,
      openLayoutMenu: () => navs().openLayoutMenu(),
      noProgSwitchable: routine().noProgSwitchable,
      toggleSessionNoProg: () => routine().toggleSessionNoProg(),
    }),
  )
  const openExerciseRest = exerciseRestMenu(update)
  const openProgressionSettings = progressionSettings(update)
  const remove = createMemo(() => removeExerciseActions({ A: A(), unit: w.unit(), cur: w.cur(), focusPointerEpoch }))
  const revealCur = box(false)
  // A past workout has no rest to time: the sets were done days ago. The hold timer stays.
  const startRest: ReturnType<typeof useUI.getState>['startRest'] = (sec, forIdx, opts) => {
    if (A().backfill || editing()) return
    useUI.getState().startRest(sec, forIdx, opts)
  }
  const modeAt = (idx: number) => edits().modeAt(idx)
  const toggles = createMemo(() =>
    setToggles({
      A: A(),
      S: S(),
      update,
      editing: editing(),
      units: w.units(),
      startRest,
      stopRest: () => useUI.getState().stopRest(),
      progressHighWater,
      collapseOn: w.collapseOn(),
      revealCur,
      modeAt,
    }),
  )
  const mutEntry = (idx: number, fn: (e: LiveEntry) => void) => edits().mutEntry(idx, fn)
  const toggle: ReturnType<typeof setToggles>['toggle'] = (idx, i, side, opts) => toggles().toggle(idx, i, side, opts)
  const checkedToggle: ReturnType<typeof setToggles>['checkedToggle'] = (idx, i, side, opts) =>
    toggles().checkedToggle(idx, i, side, opts)
  const startTimed = createTimedHolds({ A, S, editing, update, mutEntry, toggle })
  createRevealCur({
    revealCur,
    cur: w.cur,
    listMode: w.listMode,
    listRef: w.listRef,
    hdrRef: w.hdrRef,
    scrollToUnit: w.scrollToUnit,
  })
  const navigateUnit = (direction: number) => navs().navigateUnit(direction)
  const focusUnit = (firstIdx: number) => navs().focusUnit(firstIdx)
  createWorkoutKeys({
    listMode: w.listMode,
    listRef: w.listRef,
    scrollToUnit: w.scrollToUnit,
    focusUnit,
    modeAt,
    startTimed,
    checkedToggle,
    navigateUnit,
  })
  createPresenceHeartbeat(editing)

  return {
    edits,
    routine,
    navs,
    menu,
    remove,
    addExercise,
    openExerciseRest,
    openProgressionSettings,
    navigateUnit,
    focusUnit,
    startTimed,
    checkedToggle,
    toggle,
    mutEntry,
    setField: (idx: number, i: number, f: SetNumField, v: number | null | undefined) => edits().setField(idx, i, f, v),
    pairAt: (first: number, second: number) => edits().pairAt(first, second),
    unpairAt: (idx: number) => edits().unpairAt(idx),
    moveUnitAt: (idx: number, direction: number, own?: boolean) => edits().moveUnitAt(idx, direction, own),
    toggleAt: (idx: number, i: number, side: Side | undefined, onFocusProgress?: FocusProgress) =>
      checkedToggle(idx, i, side, { onFocusProgress }),
  }
}

export type WorkoutActions = ReturnType<typeof createWorkoutActions>
