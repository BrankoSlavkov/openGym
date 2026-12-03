// What the start chooser offers (StartChooser.solid.tsx, no session running): today's plan and the
// other routines. A day trained separately (#908) offers its next session not done yet, as the tab
// bar's Start does; the combined plan would start every routine of the day as one workout.
import type { Routine } from '../../lib/domain-types.ts'
import type { ProfileState } from './store-types.ts'
import { dayApart, nextSessionIds } from '../../lib/day-sessions.ts'
import { effectiveRoutines, effectiveRoutineIds } from '../../lib/history.ts'
import { pinState } from '../../lib/queue.ts'

export interface StartChoice {
  todayIds: string[]
  todayRoutines: Routine[]
  todayName: string
  /** Today was rescheduled (a fulfilled pin is no override). */
  todayOvr: boolean
  others: Routine[]
}

export function startChoice(S: ProfileState, today: string): StartChoice {
  const apart = dayApart(S, today)
  const todayIds = apart ? nextSessionIds(S, today) || [] : effectiveRoutineIds(S, today)
  const todayRoutines = apart
    ? todayIds.map((id) => S.routines.find((r) => r.id === id)).filter((r) => r !== undefined)
    : effectiveRoutines(S, today)
  const plan = S.dayPlan?.[today]
  const todayOvr = plan !== undefined && pinState(S, plan) !== 'done'
  const idSet = new Set(todayIds)
  return {
    todayIds,
    todayRoutines,
    todayName: todayRoutines.map((r) => r.name).join(' + '),
    todayOvr,
    others: S.routines.filter((r) => !idSet.has(r.id)),
  }
}
