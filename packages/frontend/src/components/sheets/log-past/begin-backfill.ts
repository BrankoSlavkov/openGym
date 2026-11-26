// Starting a session logged into the past (migration-plan.md, B4; was in LogPastWorkout.tsx). A
// backfilled session is built the way a live one is (buildCombinedEntries → buildPlannedEntry), so
// its entries carry the same stamps: the routine list, per-entry rid and the plan, no top-level
// routineId. One routine from the picker, or every routine of a missed combined day. Only from the
// history before that day (historyAsOf): a session logged later must not hand its progression back
// to the day it skipped. `backfill` on the active session is what tells the workout screen to drop
// the clock and the rest timers, and tells the finish path to file the workout where its date
// belongs instead of at the end.
import { useUI } from '../../../store/useUI.ts'
import { uid } from '../../../lib/format.ts'
import { navToWorkout } from '../../../lib/nav.ts'
import { buildCombinedEntries, deriveSessionName } from '../../../lib/session-merge.ts'
import { backfillStart, historyAsOf } from '../../../lib/backfill.ts'
import { S, update } from '../shared/store.ts'

export interface BackfillStart {
  iso: string
  time: string
  durationMin: number
  routineIds: string[]
  replaceId: string | null
}

export function beginBackfill({ iso, time, durationMin, routineIds, replaceId }: BackfillStart) {
  const st = S()
  const start = backfillStart(iso, time)
  const past = historyAsOf(st, { d: iso, start, replaceId })
  const { entries, routineIds: rids, routines } = buildCombinedEntries(past, routineIds || [])
  update((s) => {
    s.active = {
      id: uid(),
      d: iso,
      start,
      routineIds: rids,
      name: (routines.length ? deriveSessionName(routines.map((r) => r.name)) : 'Freestyle') ?? undefined,
      bw: null,
      cur: 0,
      entries,
      backfill: { durationMin, replaceId: replaceId || null },
      // Same layout snapshot as a live session (see beginWorkout).
      workoutView: st.workoutView || 'cards',
    }
  })
  useUI.getState().stopRest()
  navToWorkout()
}
