import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { ActiveEntry, ActiveSession } from '../../lib/domain-types.ts'

export function useEntryRefs() {
  // Superset flow: center the actionable row when completing a set moves to the partner or
  // back to the first exercise of the next round. Entry-bound maps keep repeated exercise IDs
  // distinct, while each rendered set index identifies the existing row within that entry.
  const exRefs = useRef(new Map<ActiveEntry, HTMLElement>())
  const setRefs = useRef(new Map<ActiveEntry, Map<number, HTMLElement>>())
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

/** Drops the refs of entries this render no longer shows. */
export function usePruneEntryRefs({
  A,
  exRefs,
  setRefs,
}: {
  A: ActiveSession
  exRefs: RefObject<Map<ActiveEntry, HTMLElement>>
  setRefs: RefObject<Map<ActiveEntry, Map<number, HTMLElement>>>
}) {
  useEffect(() => {
    const liveEntries = new Set(A.entries)
    for (const entry of exRefs.current.keys()) {
      if (!liveEntries.has(entry)) exRefs.current.delete(entry)
    }
    for (const entry of setRefs.current.keys()) {
      if (!liveEntries.has(entry)) setRefs.current.delete(entry)
    }
  })
}
