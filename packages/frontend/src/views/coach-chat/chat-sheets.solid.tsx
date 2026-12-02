/** @jsxImportSource @solidjs/web */
// The sheets behind the chat's chips and menu. The routine to improve and the history show the profile
// as it was when they were opened; the settings ones follow it. The menu is CoachMenu.solid.tsx.
import * as stylex from '@stylexjs/stylex'
import { useStore } from '../../store/useStore.ts'
import { openCoachSheet } from '../../components/coach/coach-sheet.solid.tsx'
import AiConsentSection from '../../components/AiConsentSection.solid.tsx'
import CoachSeesSection from '../../components/CoachSees.solid.tsx'
import { styles as cc } from '../CoachChat.styles.ts'
import CadenceSheet from './CadenceSheet.solid.tsx'
import CohortSheet from './CohortSheet.solid.tsx'
import type { CoachChatActions } from './create-coach-chat.solid.ts'
import HistorySheet from './HistorySheet.solid.tsx'
import RoutinePicker from './RoutinePicker.solid.tsx'

export const pickRoutine = (chat: CoachChatActions) => {
  const routines = useStore.getState().S.routines || []
  openCoachSheet((close) => <RoutinePicker routines={routines} close={close} askImprove={chat.askImprove} />)
}

export const showCohort = () => openCoachSheet(() => <CohortSheet />)

export const showHistory = () => {
  const S = useStore.getState().S
  openCoachSheet((close) => <HistorySheet S={S} close={close} />)
}

export const cadenceSheet = () => openCoachSheet(() => <CadenceSheet />)

export const coachSeesSheet = () =>
  openCoachSheet(() => (
    <div {...stylex.attrs(cc.menu)}>
      <CoachSeesSection />
    </div>
  ))

export const aiConsentSheet = () =>
  openCoachSheet(() => (
    <div {...stylex.attrs(cc.menu)}>
      <AiConsentSection />
    </div>
  ))
