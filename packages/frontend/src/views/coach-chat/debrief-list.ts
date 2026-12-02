// How a debrief's lists and score read.
import type { CoachProposalLike } from '../../lib/coach.ts'

/** What a debrief shows: from the waiting proposal, or a logged one. */
export type DebriefData = Pick<CoachProposalLike, 'score' | 'workout' | 'highlights' | 'watch' | 'nextTime'>

export const debriefScore = (score: unknown): number | null =>
  typeof score === 'number' && Number.isFinite(score) ? Math.max(1, Math.min(10, score)) : null

export const scoreWord = (s: number) =>
  s >= 9 ? 'Excellent session' : s >= 7 ? 'Good session' : s >= 5 ? 'Solid session' : 'Tough session'

export const DEBRIEF_LISTS = [
  { key: 'highlights', icon: 'checkCircle', tint: 'var(--green)', title: 'What went well' },
  { key: 'watch', icon: 'warning', tint: 'var(--yellow)', title: 'Worth watching' },
  { key: 'nextTime', icon: 'arrowUp', tint: 'var(--acc)', title: 'Next time' },
] as const
