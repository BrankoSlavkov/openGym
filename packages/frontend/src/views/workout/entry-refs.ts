// Superset flow: center the actionable row when completing a set moves to the partner or back to
// the first exercise of the next round. Entry-bound maps keep repeated exercise IDs distinct, while
// each rendered set index identifies the existing row within that entry. Shared by React's
// useEntryRefs and the Solid createEntryRefs.
import type { ActiveEntry } from '../../lib/domain-types.ts'
import type { Box } from './box.ts'

export type ExRefs = Box<Map<ActiveEntry, HTMLElement>>
export type SetRefs = Box<Map<ActiveEntry, Map<number, HTMLElement>>>

export interface EntryRefs {
  exRefs: ExRefs
  setRefs: SetRefs
  /** An exercise block's element, or null when it goes (its set rows go with it). */
  bindExRef: (entry: ActiveEntry | undefined, el: HTMLElement | null) => void
  /** A set row's element by its index in the entry, or null when it goes. */
  bindSetRef: (entry: ActiveEntry | undefined, setIdx: number, el: HTMLElement | null) => void
}

export function entryRefs(): EntryRefs {
  const exRefs: ExRefs = { current: new Map() }
  const setRefs: SetRefs = { current: new Map() }
  const bindExRef = (entry: ActiveEntry | undefined, el: HTMLElement | null) => {
    if (!entry) return
    if (el) exRefs.current.set(entry, el)
    else {
      exRefs.current.delete(entry)
      setRefs.current.delete(entry)
    }
  }
  const bindSetRef = (entry: ActiveEntry | undefined, setIdx: number, el: HTMLElement | null) => {
    if (!entry) return
    let refs = setRefs.current.get(entry)
    if (el) {
      if (!refs) {
        refs = new Map()
        setRefs.current.set(entry, refs)
      }
      refs.set(setIdx, el)
    } else if (refs) {
      refs.delete(setIdx)
      if (!refs.size) setRefs.current.delete(entry)
    }
  }
  return { exRefs, setRefs, bindExRef, bindSetRef }
}

/** Drops the refs of entries the screen no longer shows. */
export function pruneEntryRefs(entries: readonly ActiveEntry[], exRefs: ExRefs, setRefs: SetRefs): void {
  const live = new Set(entries)
  for (const entry of exRefs.current.keys()) if (!live.has(entry)) exRefs.current.delete(entry)
  for (const entry of setRefs.current.keys()) if (!live.has(entry)) setRefs.current.delete(entry)
}
