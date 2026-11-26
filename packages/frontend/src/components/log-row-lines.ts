// The second line of a recovery session's row and an activity's row (History, the calendar), shared
// by the React rows (RecoverySheet.tsx, ActivitySheet.tsx) and the Solid ones (RecoveryRow.solid.tsx,
// ActivityRow.solid.tsx; migration-plan.md, C2).
import type { AppState } from '../lib/domain-types.ts'
import { fmtDate, fmtNum } from '../lib/format.ts'
import type { recoverySessionsOf } from '../lib/recovery-sessions.ts'
import type { activitiesOf } from '../lib/activities.ts'

export type RecoverySession = ReturnType<typeof recoverySessionsOf>[number]
export type Activity = ReturnType<typeof activitiesOf>[number]

// Distances in the profile's unit: km, or miles next to lb.
const MI = 1.609344
export const distText = (S: Pick<AppState, 'unit'> | null | undefined, km: number) =>
  S?.unit === 'lb' ? `${fmtNum(Math.round((km / MI) * 10) / 10)} mi` : `${fmtNum(Math.round(km * 10) / 10)} km`

/** "12 Mar · 15 min · after legs" (the date only where the list is not already by day). */
export const recoveryLine = (r: RecoverySession, showDate = true) =>
  [showDate ? fmtDate(r.d, true) : null, `${r.min} min`, r.note].filter(Boolean).join(' · ')

/** "12 Mar · 40 min · 8 km · easy". */
export const activityLine = (S: Pick<AppState, 'unit'> | null | undefined, a: Activity, showDate = true) =>
  [showDate ? fmtDate(a.d, true) : null, `${a.min} min`, a.km ? distText(S, a.km) : null, a.note]
    .filter(Boolean)
    .join(' · ')
