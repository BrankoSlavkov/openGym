import ChatInput from '../../components/ChatInput.tsx'
import Icon from '../../components/Icon.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import type { Dispatch, SetStateAction } from 'react'
import type { CoachLiveStatus } from '../../lib/coach-api.ts'
import type { Workout } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'

/** What the composer needs: the quick chips' actions and the message box's state. */
interface CoachComposerProps {
  S: ProfileState
  job: CoachLiveStatus['job']
  cap: CoachLiveStatus['cap']
  maxMessageLen: number | null | undefined
  idle: boolean
  busy: boolean
  lastWorkout: Workout | null
  community: boolean
  askReview: () => Promise<void>
  askDebrief: () => Promise<void>
  pickRoutine: () => void
  showCohort: () => void
  text: string
  setText: Dispatch<SetStateAction<string>>
  send: () => Promise<void>
  placeholder: string
  expanded: boolean
  setExpanded: Dispatch<SetStateAction<boolean>>
}

// The bottom of the chat: the quick chips, the message box and the day's run count.
export default function CoachComposer({
  S,
  job,
  cap,
  maxMessageLen,
  idle,
  busy,
  lastWorkout,
  community,
  askReview,
  askDebrief,
  pickRoutine,
  showCohort,
  text,
  setText,
  send,
  placeholder,
  expanded,
  setExpanded,
}: CoachComposerProps) {
  return (
    <div {...sx('composer', cc.composer)}>
      {idle && !busy && (
        <div {...sx(null, cc.chipsRow)}>
          <button {...sx('qchip', cc.qchip)} onClick={askReview}>
            <Icon name="sparkles" {...sx(null, cc.qchipIcon)} />
            Review my training
          </button>
          {!!lastWorkout && (
            <button {...sx('qchip', cc.qchip)} onClick={askDebrief}>
              <Icon name="checkCircle" {...sx(null, cc.qchipIcon)} />
              Last workout
            </button>
          )}
          {!!(S.routines || []).length && (
            <button {...sx('qchip', cc.qchip)} onClick={pickRoutine}>
              <Icon name="wrench" {...sx(null, cc.qchipIcon)} />
              Improve a routine
            </button>
          )}
          {community && (
            <button {...sx('qchip', cc.qchip)} onClick={showCohort}>
              <Icon name="person" {...sx(null, cc.qchipIcon)} />
              Compare
            </button>
          )}
        </div>
      )}
      <div {...sx(null, cc.composerIn)}>
        <ChatInput
          value={text}
          onChange={setText}
          onSend={send}
          placeholder={placeholder}
          disabled={!!job}
          maxLength={maxMessageLen || 1000}
          expanded={expanded}
          setExpanded={setExpanded}
        />
        <button {...sx('send', cc.send)} onClick={send} disabled={!text.trim() || busy || !!job} aria-label="Send">
          <Icon name="arrowUp" />
        </button>
      </div>
      {!!cap && (cap.limit ?? 0) > 0 && (
        <div {...sx('composer-cap', cc.composerCap)}>{`${cap.used} of ${cap.limit} Coach runs used today`}</div>
      )}
    </div>
  )
}
