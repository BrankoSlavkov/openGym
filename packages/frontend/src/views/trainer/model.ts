import { type MemberSummary, type Person } from '../../components/trainer-types.ts'
import { fmtDaysAgo } from '../../lib/format.ts'
import { categoryLabel } from '../../lib/sharing-labels.ts'

/** Something that opens a member: a list row, or a gym member (who has no grant row). */
export type Openable = { member: Person }

export function metaLine(s: MemberSummary | undefined, today: string) {
  if (!s || !('lastWorkout' in s))
    return s?.shares?.length ? `Shares: ${s.shares.map(categoryLabel).join(', ')}` : 'Shares nothing right now'
  const parts = [s.lastWorkout ? `Trained ${fmtDaysAgo(s.lastWorkout, today)}` : 'No workout yet']
  if (s.streak) parts.push(`${s.streak} wk streak`)
  return parts.join(' · ')
}
