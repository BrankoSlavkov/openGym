/** @jsxImportSource @solidjs/web */
// One line of the thread, by its kind. The rows are keyed by the line's id, so a poll or a profile
// edit updates a row in place.
import { createMemo, For, Match, Show, Switch } from 'solid-js'
import { useStore, type ProfileState } from '../../store/useStore.ts'
import { fmtChatTimestamp } from '../../lib/format.ts'
import { profileLines, logEntry } from '../../lib/coach.ts'
import type { CoachChatLine } from '../../lib/domain-types.ts'
import ActionCards from '../../components/coach-actions/ActionCards.solid.tsx'
import Sources from '../../components/coach-actions/Sources.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { bubble } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import Bubble from './Bubble.solid.tsx'
import Recap from './Recap.solid.tsx'
import { WIDE } from './wide.ts'

/** `S`: the profile as the plan's words need it (COACH_FIELDS.plan). */
interface MessageProps {
  m: CoachChatLine
  S: ProfileState
}

const DECIDED = new Set(['applied', 'dismissed', 'debrief'])
const PLAIN = new Set(['reverted', 'nochange', 'error', 'text'])

export default function Message(props: MessageProps) {
  const kind = createMemo(() => props.m.kind ?? '')
  const answered = createMemo(
    () => kind() === 'text' && props.m.role === 'coach' && !!(props.m.actions?.length || props.m.sources?.length),
  )
  return (
    <Switch>
      <Match when={kind() === 'intake'}>
        <Intake at={props.m.at} />
      </Match>
      <Match when={DECIDED.has(kind())}>
        <Decided m={props.m} S={props.S} />
      </Match>
      <Match when={answered()}>
        <div {...sx(null, cc.msg, cc.msgCoach)} style={props.m.actions?.length ? WIDE : undefined}>
          <div {...sx(null, bubble.bub, bubble.coach)}>{props.m.text}</div>
          <ActionCards actions={props.m.actions} S={props.S} />
          <Sources list={props.m.sources} />
          <Time at={props.m.at} />
        </div>
      </Match>
      <Match when={PLAIN.has(kind())}>
        <Bubble role={props.m.role ?? ''} kind={kind()} at={props.m.at}>
          {props.m.text}
        </Bubble>
      </Match>
    </Switch>
  )
}

function Time(props: { at: number | undefined }) {
  return <Show when={props.at}>{(at) => <div {...sx(null, cc.msgTime)}>{fmtChatTimestamp(at())}</div>}</Show>
}

/** The answers, rendered from the live profile, so an edit later is reflected rather than duplicated. */
function Intake(props: { at: number | undefined }) {
  const profile = useStore.select((s) => s.S.coach?.profile)
  const lines = createMemo(() => profileLines(profile()))
  return (
    <Bubble role="user" at={props.at}>
      Here is what I am working with:
      <ul {...sx(null, bubble.list)}>
        <For each={lines()} keyed={false}>
          {(l) => <li {...sx(null, bubble.item)}>{l()}</li>}
        </For>
      </ul>
    </Bubble>
  )
}

/** A decision about a proposal: what was said, and the proposal itself, from the log. */
function Decided(props: MessageProps) {
  const ref = createMemo(() => props.m.ref)
  const log = useStore.select((s) => s.S.coach?.log)
  const entry = createMemo(() => {
    const id = ref()
    return id ? logEntry({ coach: { log: log() } }, id) : null
  })
  return (
    <div {...sx(null, cc.msg, cc.msgCoach)} style={entry() ? WIDE : undefined}>
      <Show when={props.m.text}>{(text) => <div {...sx(null, bubble.bub, bubble.coach)}>{text()}</div>}</Show>
      <Show when={entry()}>{(e) => <Recap entry={e()} S={props.S} />}</Show>
      <Time at={props.m.at} />
    </div>
  )
}
