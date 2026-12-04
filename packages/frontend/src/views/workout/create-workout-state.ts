// What the running workout screen reads (ActiveWorkout.tsx): the session and profile, the
// layout, the current exercise and its unit, and the first of the screen's primitives in the order
// E2 set (migration-plan.md): circuit auto-open, auto-advance, opened units, entry refs, high water,
// swipe hint, superset scroll, list scroll. The rest follow in create-workout-actions.ts.
import { createEffect, createMemo, createSignal } from 'solid-js'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { setsDoneActive, setUnitsTotal, supersetUnits, unitOf } from '../../lib/history.ts'
import { isPaused } from '../../lib/workout-pause.ts'
import { box, type Box } from './box.ts'
import { entrySlots } from './entry-slots.ts'
import { unitScroller } from './scroll-to-unit.ts'
import type { Update } from './store-types.ts'
import { clampCur, screenView, sessionWeight } from './workout-screen-core.ts'
import { createCircuitAutoOpen } from './createCircuitAutoOpen.ts'
import { createAutoAdvance } from './createAutoAdvance.ts'
import { createOpenedUnits } from './createOpenedUnits.ts'
import { createEntryRefs } from './createEntryRefs.ts'
import { createProgressHighWater } from './createProgressHighWater.ts'
import { createSwipeHint } from './createSwipeHint.ts'
import { createSupersetScroll } from './createSupersetScroll.ts'
import { createListScroll } from './createListScroll.ts'

/** The store's write, read when it runs (a test may put its own in the store). */
export const storeUpdate: Update = (fn, push) => useStore.getState().update(fn, push)

/** A box whose writes also bump a signal: the Focus pointer epoch the workout's functions bump. */
function epochBox(): { box: Box<number>; epoch: () => number } {
  const [epoch, setEpoch] = createSignal(0)
  let now = 0
  const b = {
    get current() {
      return now
    },
    set current(v: number) {
      now = v
      setEpoch(v)
    },
  }
  return { box: b, epoch }
}

export function createWorkoutState() {
  const active = useStore.select((s) => s.S.active)
  // Drawn only while a session runs (Workout.tsx); the last one is kept while the screen goes.
  const A = createMemo<ActiveSession>((prev) => active() ?? (prev as ActiveSession))
  const S = useStore.select((s) => s.S)
  const update = storeUpdate
  // Only what the screen shows of the two timers: a rest or hold ticks every second.
  const working = useUI.select((s) => !!s.work)
  const workKey = useUI.select((s) => s.work?.endsAt)
  const timerKey = useUI.select((s) => s.timer && `${s.timer.endsAt}:${s.timer.forIdx ?? ''}`)
  const entries = createMemo(() => A().entries)
  const editing = createMemo(() => !!A().editingWorkoutId)
  const paused = createMemo(() => isPaused(A()))
  // Paused here, by a reload of a paused workout or on another device (#976): the timers hold too.
  createEffect(paused, (p) => {
    if (p) useUI.getState().pauseAuto()
  })
  // Ticking a set replaces the entries array, but the list's grouping only changes when its
  // exercises move, are added or removed, or a superset is paired or split.
  const units = createMemo(() => supersetUnits(entries()), {
    equals: (a, b) => a.length === b.length && a.every((unit, i) => unit.join('-') === b[i]?.join('-')),
  })
  const cur = createMemo(() => clampCur(A()))
  const unit = createMemo(() => (entries().length ? unitOf(units(), cur()) : []))
  const unitIdx = createMemo(() => units().findIndex((u) => u === unit()))
  const isSuperset = createMemo(() => unit().length > 1)
  const layout = createMemo(() => screenView(A(), S()))
  const workoutView = createMemo(() => layout().view)
  const listMode = createMemo(() => layout().listMode)
  const focusMode = createMemo(() => layout().focusMode)
  const dense = createMemo(() => layout().dense)
  // Finished exercises fold away in the list (#241); the session's own choice wins over the saved one.
  const collapseOn = createMemo(() => listMode() && !!(A().collapseCompleted ?? S().collapseCompleted))
  // Cards and Focus: Prev, Next and the swipe jump over finished exercises (#523).
  const skipDone = createMemo(() => !listMode() && S().skipCompleted === true)
  const wc = createMemo(() => workoutControls(S()))
  const total = createMemo(() => setUnitsTotal(entries()))
  const done = createMemo(() => setsDoneActive(A()))
  const weight = createMemo(() => sessionWeight(A(), S()))

  createCircuitAutoOpen(() => A().id ?? '')
  createAutoAdvance({ listMode, editing, update })
  const openedUnits = createOpenedUnits({ entries, units, cur, collapseOn })
  const refs = createEntryRefs(entries)
  // Superset members are keyed by index; after each prune the maps follow the new entry objects.
  const slots = entrySlots(refs)
  createEffect(entries, (list) => slots.sync(list))
  const pointer = epochBox()
  const progressHighWater = createProgressHighWater(entries)
  createSwipeHint({ S, entries, cur, listMode, update })
  const listRef = box<HTMLElement | null>(null)
  const hdrRef = box<HTMLElement | null>(null)
  const lastCur = createSupersetScroll({
    entries,
    cur,
    unit,
    isSuperset,
    listMode,
    exRefs: refs.exRefs,
    setRefs: refs.setRefs,
    hdrRef,
    listRef,
  })
  const scrollToUnit = unitScroller(hdrRef, listRef)
  const [visibleExercise, setVisibleExercise] = createListScroll({
    workoutId: () => A().id ?? '',
    cur,
    listMode,
    workoutView,
    hdrRef,
    listRef,
    scrollToUnit,
  })

  return {
    A,
    S,
    update,
    working,
    workKey,
    timerKey,
    entries,
    editing,
    paused,
    units,
    cur,
    unit,
    unitIdx,
    isSuperset,
    workoutView,
    listMode,
    focusMode,
    dense,
    collapseOn,
    skipDone,
    wc,
    total,
    done,
    weight,
    ...openedUnits,
    ...refs,
    slots,
    focusPointerEpoch: pointer.box,
    pointerEpoch: pointer.epoch,
    progressHighWater,
    listRef,
    hdrRef,
    lastCur,
    scrollToUnit,
    visibleExercise,
    setVisibleExercise,
  }
}

export type WorkoutState = ReturnType<typeof createWorkoutState>
