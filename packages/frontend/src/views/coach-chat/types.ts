import type { useStore } from '../../store/useStore.ts'
import type { useUI } from '../../store/useUI.ts'
import type { CoachProposalLike } from '../../lib/coach.ts'
import type { ProfileState } from '../../store/useStore.ts'

export type Update = (mut: (s: ProfileState) => void) => void
export type Toast = (msg: string) => void
export type OpenSheet = ReturnType<typeof useUI.getState>['openSheet']
export type AppConfig = ReturnType<typeof useStore.getState>['config']
/** What a proposal card gets: the proposal, the profile and the ways to change it. */
export interface CardProps {
  p: CoachProposalLike
  S: ProfileState
  update: Update
  toast: Toast
  refresh: () => unknown
}
