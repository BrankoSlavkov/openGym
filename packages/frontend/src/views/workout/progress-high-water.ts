// How many sets of each exercise have been ticked at most so far: ticking a set again that was
// already counted is a re-check and starts no rest (set-toggle.ts). Index-keyed like the entries.
// Shared by React's useProgressHighWater and the Solid createProgressHighWater.
import type { ActiveEntry } from '../../lib/domain-types.ts'

/** The ticked sets of each entry: the marks a session opens with, and after its length changes. */
export const doneCounts = (entries: readonly ActiveEntry[]) =>
  entries.map((e) => (e.sets ?? []).filter((s) => s.done).length)

/** The number of set rows of each entry. */
export const setCounts = (entries: readonly ActiveEntry[]) => entries.map((e) => e.sets?.length ?? 0)

/**
 * A removed set takes its tick with it (deleteActiveSet): the exercise's mark comes down to what is
 * ticked now, or ticking the next set would read as a re-check and start no rest. Only on the way
 * down; a set added or put back by Undo leaves the mark where it is. Changes `marks` in place.
 * When the number of exercises changed, the marks are re-baselined elsewhere and this does nothing.
 */
export function lowerMarksForRemovedSets(
  marks: number[],
  was: readonly number[],
  now: readonly number[],
  entries: readonly ActiveEntry[],
): void {
  if (was.length !== now.length) return
  now.forEach((n, k) => {
    if (n < (was[k] ?? 0)) marks[k] = Math.min(marks[k] || 0, (entries[k]?.sets ?? []).filter((s) => s.done).length)
  })
}
