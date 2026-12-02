import { monthLabel } from '../lib/challenge-copy.ts'
import { earnedBadges, pinnedBadges, pinnedIds, type EarnedBadge } from '../lib/levels.ts'
import { streakInfo } from '../lib/streak.ts'
import type { AppState } from '../lib/domain-types.ts'

export const badgeName = (b: EarnedBadge) =>
  b.kind === 'streak' ? `${b.weeks} week streak` : (b.gold ? 'Gold month' + ' · ' : '') + monthLabel(b.key ?? '')

// Before anyone pins a badge, there is no need to walk their streak history.
export function profilePinnedBadges(S: AppState) {
  return pinnedIds(S).length ? pinnedBadges(S, null, earnedBadges(S, streakInfo(S))) : []
}
