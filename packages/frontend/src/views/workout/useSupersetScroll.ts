import { useEffect, useRef } from 'react'
import type { ActiveEntry, ActiveSession } from '../../lib/domain-types.ts'
import type { Box } from './box.ts'
import type { ExRefs, SetRefs } from './entry-refs.ts'
import { supersetScroll } from './superset-scroll.ts'

// The rule is in superset-scroll.ts (shared with createSupersetScroll.solid.ts).
export function useSupersetScroll({
  A,
  cur,
  unit,
  isSuperset,
  listMode,
  exRefs,
  setRefs,
  hdrRef,
  listRef,
}: {
  A: ActiveSession
  cur: number
  unit: number[]
  isSuperset: boolean
  listMode: boolean
  exRefs: ExRefs
  setRefs: SetRefs
  hdrRef: Box<HTMLElement | null>
  listRef: Box<HTMLElement | null>
}) {
  // What this render shows, for a scroll that may run after it.
  const shown = useRef<{ entries: ActiveEntry[]; cur: number }>({ entries: A.entries, cur })
  shown.current = { entries: A.entries, cur }
  const lastCur = useRef<number | null>(null)
  useEffect(
    () =>
      supersetScroll({
        lastCur,
        cur,
        unit,
        isSuperset,
        listMode,
        shown: () => shown.current,
        exRefs,
        setRefs,
        hdrRef,
        listRef,
      }),
    [cur, isSuperset, listMode, A.entries.length],
  )
  return lastCur
}
