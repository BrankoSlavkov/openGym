import { useEffect, useRef } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { entryRefs, pruneEntryRefs, type EntryRefs, type ExRefs, type SetRefs } from './entry-refs.ts'

// The maps live in entry-refs.ts (shared with createEntryRefs.solid.ts).
export function useEntryRefs(): EntryRefs {
  const refs = useRef<EntryRefs | null>(null)
  refs.current ??= entryRefs()
  return refs.current
}

/** Drops the refs of entries this render no longer shows. */
export function usePruneEntryRefs({ A, exRefs, setRefs }: { A: ActiveSession; exRefs: ExRefs; setRefs: SetRefs }) {
  useEffect(() => pruneEntryRefs(A.entries, exRefs, setRefs))
}
