/** @jsxImportSource @solidjs/web */
// Solid side of useEntryRefs and usePruneEntryRefs (entry-refs.ts): the elements of each exercise
// block and set row, by entry. Solid never calls a ref with null, so the refs of entries no longer
// shown are dropped whenever the session's entries change (the store hands a new list per write).
import { createEffect } from 'solid-js'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { entryRefs, pruneEntryRefs, type EntryRefs } from './entry-refs.ts'

export function createEntryRefs(entries: () => readonly ActiveEntry[]): EntryRefs {
  const refs = entryRefs()
  createEffect(entries, (live) => pruneEntryRefs(live, refs.exRefs, refs.setRefs))
  return refs
}
