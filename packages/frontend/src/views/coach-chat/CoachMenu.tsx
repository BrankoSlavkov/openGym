import * as stylex from '@stylexjs/stylex'
import { closeThenNav } from '../../lib/nav.ts'
import { DEMO } from '../../lib/demo.ts'
import { canRevert } from '../../lib/coach.ts'
import { AiConsentSection } from '../../components/CoachConsentSheet.tsx'
import { CoachSeesSection } from '../../components/CoachSees.tsx'
import { Row } from '../../components/ui.tsx'
import { styles as cc } from '../CoachChat.styles.ts'
import { cadenceLabel, cadenceSheet } from './CadenceSheet.tsx'
import type { CoachNamespace, Workout } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'
import type { OpenSheet, Update } from './types.ts'

/** What the Coach menu needs: the thread's state and the actions behind its rows. */
interface CoachMenuProps {
  close: () => void
  S: ProfileState
  coach: CoachNamespace
  idle: boolean
  lastWorkout: Workout | null
  community: boolean
  openSheet: OpenSheet
  update: Update
  askReview: () => Promise<void>
  askDebrief: () => Promise<void>
  askNewPlan: () => Promise<void>
  pickRoutine: () => void
  showCohort: () => void
  showHistory: () => void
  doRevert: () => void
}

// The Coach's menu sheet (the header's More button).
export default function CoachMenu({
  close,
  S,
  coach,
  idle,
  lastWorkout,
  community,
  openSheet,
  update,
  askReview,
  askDebrief,
  askNewPlan,
  pickRoutine,
  showCohort,
  showHistory,
  doRevert,
}: CoachMenuProps) {
  return (
    <div {...stylex.props(cc.menu)}>
      <h3>Coach</h3>
      <div className="sect-b">
        {idle && (
          <Row
            icon="sparkles"
            iconTint="var(--acc)"
            title="Ask for a review"
            subtitle="What would the Coach change after your last sessions?"
            accessory="chevron"
            onClick={() => {
              close()
              void askReview()
            }}
          />
        )}
        {idle && !!lastWorkout && (
          <Row
            icon="checkCircle"
            iconTint="var(--green)"
            title="Review my last workout"
            subtitle="What went well, what to watch, what to do next time"
            accessory="chevron"
            onClick={() => {
              close()
              void askDebrief()
            }}
          />
        )}
        {idle && !!(S.routines || []).length && (
          <Row
            icon="wrench"
            iconTint="var(--orange)"
            title="Improve a routine"
            subtitle="Pick one; the Coach works on just that"
            accessory="chevron"
            onClick={() => {
              close()
              pickRoutine()
            }}
          />
        )}
        {community && (
          <Row
            icon="person"
            iconTint="var(--teal)"
            title="Compare with others here"
            subtitle="Anonymous medians from this instance"
            accessory="chevron"
            onClick={() => {
              close()
              showCohort()
            }}
          />
        )}
        <Row
          icon="history"
          iconTint="var(--blue)"
          title="Everything the Coach proposed"
          subtitle="Plans, suggestions and debriefs, kept"
          accessory="chevron"
          onClick={() => {
            close()
            showHistory()
          }}
        />
        {idle && (
          <Row
            icon="clipboard"
            iconTint="var(--indigo)"
            title="Start a new plan"
            subtitle="A fresh plan from your answers; your workouts stay"
            accessory="chevron"
            onClick={() => {
              close()
              void askNewPlan()
            }}
          />
        )}
        <Row
          icon="pencil"
          iconTint="var(--indigo)"
          title="Edit my answers"
          subtitle="Goal, days, equipment, limits"
          accessory="chevron"
          onClick={() => closeThenNav(close, '/coach/intake?edit=1')}
        />
        <Row
          icon="clock"
          iconTint="var(--purple)"
          title="Automatic reviews"
          subtitle={cadenceLabel(coach)}
          accessory="chevron"
          onClick={() => {
            close()
            cadenceSheet(openSheet, update)
          }}
        />
        <Row
          icon="list"
          iconTint="var(--teal)"
          title="What the Coach sees"
          subtitle="Choose what it may read, and whether it may search the web"
          accessory="chevron"
          onClick={() => {
            close()
            openSheet(() => (
              <div {...stylex.props(cc.menu)}>
                <CoachSeesSection />
              </div>
            ))
          }}
        />
        {!DEMO && (
          <Row
            icon="shield"
            iconTint="var(--green)"
            title="AI data sharing"
            subtitle="Who may see your training"
            accessory="chevron"
            onClick={() => {
              close()
              openSheet(() => (
                <div {...stylex.props(cc.menu)}>
                  <AiConsentSection />
                </div>
              ))
            }}
          />
        )}
        {canRevert(S) && (
          <Row
            icon="reset"
            iconTint="var(--blue)"
            title="Undo the last Coach changes"
            accessory="chevron"
            onClick={() => {
              close()
              doRevert()
            }}
          />
        )}
      </div>
      <div style={{ height: 10 }} />
    </div>
  )
}
