import type { CoachProposalLike } from '../../lib/coach.ts'
import type { ProfileState } from '../../store/useStore.ts'

/** What a proposal card gets: the proposal, the profile and the way to ask for the status again. */
export interface CardProps {
  p: CoachProposalLike
  S: ProfileState
  refresh: () => unknown
}
