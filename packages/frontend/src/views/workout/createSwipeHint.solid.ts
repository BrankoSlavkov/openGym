/** @jsxImportSource @solidjs/web */
// Solid side of useSwipeHint (swipe-hint-show.ts): the one-time swipe hint on the first open set,
// at a quiet moment. Taken down, with a set's flash, when the screen goes.
import { createEffect, createMemo, onCleanup, untrack } from 'solid-js'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { box } from './box.ts'
import type { ProfileState, Update } from './store-types.ts'
import { clearSwipeHint, hintWanted, scheduleSwipeHint, type HintTimer } from './swipe-hint-show.ts'

export function createSwipeHint(input: {
  S: () => ProfileState
  entries: () => readonly ActiveEntry[]
  cur: () => number
  listMode: () => boolean
  update: Update
}): void {
  const hintTm: HintTimer = box(undefined)
  // A memo: an effect runs again on an unchanged key, a memo compares.
  createEffect(
    createMemo(() => {
      const S = input.S()
      const swipeSets = !!workoutControls(S).swipeSets
      const hintSeen = !!(S.hints && S.hints.swipeSets)
      return `${swipeSets}|${hintSeen}|${input.entries().length}|${input.cur()}|${input.listMode()}`
    }),
    () => {
      const S = untrack(input.S)
      if (!hintWanted(!!workoutControls(S).swipeSets, !!S.hints?.swipeSets, untrack(input.entries).length)) return
      return scheduleSwipeHint(untrack(input.listMode), input.update, hintTm)
    },
  )
  onCleanup(() => clearSwipeHint(hintTm))
}
