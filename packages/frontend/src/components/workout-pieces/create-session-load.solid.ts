/** @jsxImportSource @solidjs/web */
// The session's muscle load and its levels, worked out again only when the exercises or their ticks
// change (tickKey), never for a typed weight (migration-plan.md, E1).
import { createMemo, untrack } from 'solid-js'
import { sessionLevels, sessionLoad } from '../../lib/muscles.ts'
import { tickKey, type SessionEntries } from './session-muscles-core.ts'

export function createSessionLoad(entries: () => SessionEntries) {
  const key = createMemo(() => tickKey(entries()))
  const load = createMemo(() => {
    key()
    return untrack(() => sessionLoad(entries()))
  })
  const levels = createMemo(() => sessionLevels(load()))
  return { load, levels }
}
