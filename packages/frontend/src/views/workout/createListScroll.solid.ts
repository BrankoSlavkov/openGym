/** @jsxImportSource @solidjs/web */
// Solid side of useListScroll (list-scroll.ts): the list opens at the current exercise, and the
// chips light up the exercise at the top of the screen while it is open.
import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import type { Box } from './box.ts'
import { scrollToCurrentUnit, watchVisibleUnit } from './list-scroll.ts'
import type { unitScroller } from './scroll-to-unit.ts'

export interface ListScrollInput {
  workoutId: () => string
  cur: () => number
  listMode: () => boolean
  workoutView: () => string
  hdrRef: Box<HTMLElement | null>
  listRef: Box<HTMLElement | null>
  scrollToUnit: ReturnType<typeof unitScroller>
}

/** The exercise the chips light up in the list, and its setter (a chip tapped sets it at once). */
export function createListScroll(input: ListScrollInput) {
  const [visibleExercise, setVisibleExercise] = createSignal(untrack(input.cur))
  // Back to the marker when it moves, the layout changes or another workout opens.
  // Each key is a memo: an effect runs again on an unchanged key, a memo compares.
  createEffect(
    createMemo(() => `${input.cur()}|${input.listMode()}|${input.workoutId()}`),
    () => {
      setVisibleExercise(untrack(input.cur))
    },
  )
  createEffect(
    createMemo(() => (input.listMode() ? input.workoutId() : null)),
    (on) =>
      on == null ? undefined : watchVisibleUnit(input.hdrRef, input.listRef, (index) => setVisibleExercise(index)),
  )
  createEffect(createMemo(input.workoutView), () =>
    untrack(input.listMode) ? scrollToCurrentUnit(input.listRef, input.scrollToUnit) : undefined,
  )
  return [visibleExercise, setVisibleExercise] as const
}
