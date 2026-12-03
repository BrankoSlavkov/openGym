/** @jsxImportSource @solidjs/web */
// Solid side of useSupersetScroll (superset-scroll.ts): the next member of a superset comes into
// view after a tick. Runs whenever the marker, the superset, the layout or the number of exercises
// changes; returns the marker's last index, which workout-edits.ts moveUnitAt writes as well.
import { createEffect, createMemo, untrack } from 'solid-js'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { box, type Box } from './box.ts'
import type { ExRefs, SetRefs } from './entry-refs.ts'
import { supersetScroll } from './superset-scroll.ts'

export function createSupersetScroll(input: {
  entries: () => readonly ActiveEntry[]
  cur: () => number
  unit: () => number[]
  isSuperset: () => boolean
  listMode: () => boolean
  exRefs: ExRefs
  setRefs: SetRefs
  hdrRef: Box<HTMLElement | null>
  listRef: Box<HTMLElement | null>
}): Box<number | null> {
  const lastCur = box<number | null>(null)
  createEffect(
    // A memo: an effect runs again on an unchanged key, a memo compares.
    createMemo(() => `${input.cur()}|${input.isSuperset()}|${input.listMode()}|${input.entries().length}`),
    () =>
      untrack(() =>
        supersetScroll({
          lastCur,
          cur: input.cur(),
          unit: input.unit(),
          isSuperset: input.isSuperset(),
          listMode: input.listMode(),
          // Read when the scroll runs: the session as it is then.
          shown: () => untrack(() => ({ entries: input.entries(), cur: input.cur() })),
          exRefs: input.exRefs,
          setRefs: input.setRefs,
          hdrRef: input.hdrRef,
          listRef: input.listRef,
        }),
      ),
  )
  return lastCur
}
