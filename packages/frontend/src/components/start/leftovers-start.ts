// The exercises a last session did not get to (#985, lib/leftovers.ts), as Start offers them: the
// line that names where they are from, and starting them first. Shared by the leftovers question and
// the start picker (migration-plan.md, B8; was part of StartSheets.tsx).
import { useStore } from '../../store/useStore.ts'
import { fmtDaysAgo } from '../../lib/format.ts'
import { deriveSessionName } from '../../lib/session-merge.ts'
import type { Leftovers } from '../../lib/leftovers.ts'
import { startFlow } from './start-flow.ts'

/** Remembers the question was answered for this session (S.leftoverSeen). */
export const answered = (left: Leftovers) =>
  useStore.getState().update((s) => {
    s.leftoverSeen = left.key
  })

export const leftFrom = (left: Leftovers) =>
  `From ${deriveSessionName(left.routines.map((r) => r.name))}, ${fmtDaysAgo(left.d)}`

/** "Start with the N exercises you didn’t get to". */
export const leftoversLabel = (n: number) =>
  n === 1 ? `Start with the ${n} exercise you didn’t get to` : `Start with the ${n} exercises you didn’t get to`

/** Starts the leftovers first, then `ids` (today's plan, or nothing). */
export function startWithLeftovers(left: Leftovers, ids: string[] = []) {
  answered(left)
  startFlow(ids, { lead: left })
}
