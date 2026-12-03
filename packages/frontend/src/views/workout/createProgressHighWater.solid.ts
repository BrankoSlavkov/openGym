/** @jsxImportSource @solidjs/web */
// Solid side of useProgressHighWater (progress-high-water.ts): the ticks each exercise has had at
// most, which set-toggle.ts, workout-edits.ts and add-exercise.ts read and write through the box.
import { createEffect, createMemo, untrack } from 'solid-js'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { box, type Box } from './box.ts'
import { doneCounts, lowerMarksForRemovedSets, setCounts } from './progress-high-water.ts'

export function createProgressHighWater(entries: () => readonly ActiveEntry[]): Box<number[]> {
  const marks = box(doneCounts(untrack(entries)))
  // Re-baselined whenever the number of exercises changes (the marks are index-keyed).
  // The keys are memos: an effect runs again on an unchanged key, a memo compares.
  createEffect(
    createMemo(() => entries().length),
    () => {
      marks.current = doneCounts(untrack(entries))
    },
  )
  let last = setCounts(untrack(entries))
  createEffect(
    createMemo(() => setCounts(entries()).join(',')),
    () => {
      const live = untrack(entries)
      const was = last
      last = setCounts(live)
      lowerMarksForRemovedSets(marks.current, was, last, live)
    },
  )
  return marks
}
