// The set Focus shows of each exercise when it is not the next one to do (a dot, a chevron, Skip):
// entry index to set index. Moving, removing and adding exercises change the indexes, so the
// workout bumps an epoch then, and pointers kept under an older one count as none
// (FocusView.tsx and FocusView.solid.tsx).
import type { LiveEntry } from '../workout-block-types.ts'

export interface FocusPointers {
  epoch: number
  pointers: ReadonlyMap<number, number>
}

export const noPointers = (epoch: number): FocusPointers => ({ epoch, pointers: new Map() })

const at = (state: FocusPointers, epoch: number): FocusPointers => (state.epoch === epoch ? state : noPointers(epoch))

export function withPointer(state: FocusPointers, epoch: number, entryIdx: number, setIdx: number): FocusPointers {
  return { epoch, pointers: new Map(at(state, epoch).pointers).set(entryIdx, setIdx) }
}

/** Without the pointer of `entryIdx` (none of them: undefined), so its next set to do shows again. */
export function withoutPointer(state: FocusPointers, epoch: number, entryIdx: number | undefined): FocusPointers {
  if (state.epoch !== epoch) return noPointers(epoch)
  if (entryIdx === undefined || !state.pointers.has(entryIdx)) return state
  const pointers = new Map(state.pointers)
  pointers.delete(entryIdx)
  return { epoch, pointers }
}

/** The next set to do, or the last one when all are done. */
export const firstIncomplete = (entry: LiveEntry) => {
  const index = entry.sets.findIndex((set) => !set.done)
  return index < 0 ? Math.max(0, entry.sets.length - 1) : index
}

export const clampSet = (entry: LiveEntry, index: number) =>
  Math.min(Math.max(index, 0), Math.max(0, entry.sets.length - 1))

/** The set on screen: the pointer's, else the next one to do. */
export function shownSetIndex(state: FocusPointers, epoch: number, entryIdx: number, entry: LiveEntry): number {
  const stored = at(state, epoch).pointers.get(entryIdx)
  return clampSet(entry, stored !== undefined && Number.isInteger(stored) ? stored : firstIncomplete(entry))
}
