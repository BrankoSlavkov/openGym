/** @jsxImportSource @solidjs/web */
// The bottom of the chat: the quick chips, the message box and the day's run count.
import { Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import ChatInput from '../../components/ChatInput.solid.tsx'
import type { CoachStatusView } from '../../components/coach/create-coach-status.solid.ts'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { pickRoutine, showCohort } from './chat-sheets.solid.tsx'
import type { CoachChatActions } from './create-coach-chat.solid.ts'

interface CoachComposerProps {
  chat: CoachChatActions
  status: CoachStatusView
  community: boolean
}

export default function CoachComposer(props: CoachComposerProps) {
  const hasRoutines = useStore.select((s) => !!(s.S.routines || []).length)
  const thinking = () => !!props.status.job()
  const placeholder = () =>
    props.status.pending()?.kind === 'create'
      ? 'What should change?'
      : thinking()
        ? 'Coach is thinking…'
        : 'Message the Coach…'
  return (
    <div {...sx('composer', cc.composer)}>
      <Show when={props.chat.idle() && !props.chat.busy()}>
        <div {...sx(null, cc.chipsRow)}>
          <Chip icon="sparkles" label="Review my training" onClick={() => void props.chat.askReview()} />
          <Show when={props.chat.lastWorkout()}>
            <Chip icon="checkCircle" label="Last workout" onClick={() => void props.chat.askDebrief()} />
          </Show>
          <Show when={hasRoutines()}>
            <Chip icon="wrench" label="Improve a routine" onClick={() => pickRoutine(props.chat)} />
          </Show>
          <Show when={props.community}>
            <Chip icon="person" label="Compare" onClick={() => showCohort()} />
          </Show>
        </div>
      </Show>
      <div {...sx(null, cc.composerIn)}>
        <ChatInput
          value={props.chat.text()}
          onChange={props.chat.setText}
          onSend={() => void props.chat.send()}
          placeholder={placeholder()}
          disabled={thinking()}
          maxLength={props.status.maxMessageLen() || 1000}
          expanded={props.chat.expanded()}
          setExpanded={props.chat.setExpanded}
        />
        <button
          {...sx('send', cc.send)}
          onClick={() => void props.chat.send()}
          disabled={!props.chat.text().trim() || props.chat.busy() || thinking()}
          aria-label="Send"
        >
          <Icon name="arrowUp" />
        </button>
      </div>
      <Show when={(props.status.cap()?.limit ?? 0) > 0 && props.status.cap()}>
        {(cap) => (
          <div {...sx('composer-cap', cc.composerCap)}>{`${cap().used} of ${cap().limit} Coach runs used today`}</div>
        )}
      </Show>
    </div>
  )
}

function Chip(props: { icon: string; label: string; onClick: () => void }) {
  return (
    <button {...sx('qchip', cc.qchip)} onClick={() => props.onClick()}>
      <Icon name={props.icon} {...sx(null, cc.qchipIcon)} />
      {props.label}
    </button>
  )
}
