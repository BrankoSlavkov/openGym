/** @jsxImportSource @solidjs/web */
// The conversation with the Coach, in Solid (migration-plan.md, D6; was CoachChat.tsx).
//
// Everything the Coach does happens here: your answers as the opening message, a typing
// bubble while a job runs (with how long it usually takes), the plan or the suggestions as a
// card you page through, a composer to say what to change, and one button that imports the
// result. History stays in the thread: come back any time, ask for a review, refine again.
//
// The thread is `S.coach.chat` (small, synced) plus whatever is live right now from the
// status poll: a running job or a pending proposal. Nothing about the proposal is copied into
// the chat until a decision is made about it, so two devices can never disagree on what is
// pending. Once decided, the chat line carries a `ref` into `S.coach.log`, where the whole
// proposal (every change, accepted or not, the notes, the evidence) is kept, so saying yes
// or no never makes it disappear. Turning the Coach off is the admin's decision, not a control
// on this screen.
//
// The cards, sheets and helpers of the chat live in ./coach-chat/, one per file; what it asks is
// components/coach/coach-requests.ts, the poll components/coach/create-coach-status.solid.ts.
import { createEffect, createMemo, For, Match, Show, Switch } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { DEMO } from '../lib/demo.ts'
import { hasConsent } from '../lib/coach.ts'
import { isOn } from '../lib/modules.ts'
import { nav } from '../lib/nav.ts'
import { createCoachGate } from '../primitives/create-coach-gate.ts'
import { createProfileView } from '../solid/create-profile-view.ts'
import { sx } from '../solid/sx.ts'
import { COACH_FIELDS } from '../components/coach/coach-fields.ts'
import { createCoachStatus, type CoachStatusView } from '../components/coach/create-coach-status.solid.ts'
import PerAccount from '../components/coach/PerAccount.solid.tsx'
import Icon from '../components/Icon.solid.tsx'
import AdaptProposal from '../components/workout-coach/AdaptProposal.solid.tsx'
import { styles as cc } from './CoachChat.styles.ts'
import Bubble from './coach-chat/Bubble.solid.tsx'
import CoachComposer from './coach-chat/CoachComposer.solid.tsx'
import { coachMenu } from './coach-chat/CoachMenu.solid.tsx'
import { createCoachChat, type CoachChatActions } from './coach-chat/create-coach-chat.solid.ts'
import { createCoachReplies } from './coach-chat/create-coach-replies.solid.ts'
import DebriefCard from './coach-chat/DebriefCard.solid.tsx'
import Message from './coach-chat/Message.solid.tsx'
import PlanCard from './coach-chat/PlanCard.solid.tsx'
import { proposalOf } from './coach-chat/proposal-data.ts'
import ReviewCard from './coach-chat/ReviewCard.solid.tsx'
import Typing from './coach-chat/Typing.solid.tsx'
import { WIDE } from './coach-chat/wide.ts'

/** The chat of whoever is signed in: another account's starts over, draft and all. */
export default function CoachChat() {
  return <PerAccount of={AccountChat} />
}

function AccountChat() {
  const storeReady = useStore.select((s) => s.ready)
  // Before the status poll: it only runs where there is a Coach to ask (see create-coach-status).
  const gate = createCoachGate({
    config: useStore.select((s) => s.config),
    user: useStore.select((s) => s.user),
    ready: storeReady,
    coachOn: useStore.select((s) => isOn(s.S, 'coach')),
    refreshConfig: () => useStore.getState().refreshConfig?.(),
  })
  const setUp = useStore.select((s) => hasConsent(s.S) && !!s.S.coach?.profile)
  const ready = createMemo(() => gate.ok() && setUp())
  const status = createCoachStatus(gate.ok)
  const chat = createCoachChat(status)

  // Not before the store has loaded: a cold start straight on #/coach would otherwise read an
  // empty state, decide there is no consent, and bounce a consenting user into the intake. Nor
  // before the server said for this session whether it has a Coach (lib/coach-gate.ts).
  createEffect(
    () => (!storeReady() || !gate.known() || ready() ? null : gate.ok() ? '/coach/intake' : '/home'),
    (away) => {
      if (away) nav(away, { replace: true })
    },
  )
  createCoachReplies(status)

  return (
    <Show when={ready()}>
      <Conversation status={status} chat={chat} />
    </Show>
  )
}

function Conversation(props: { status: CoachStatusView; chat: CoachChatActions }) {
  let end: HTMLDivElement | undefined
  const S = useStore.select((s) => s.S)
  const plan = createProfileView(S, COACH_FIELDS.plan)
  const lines = useStore.select((s) => s.S.coach?.chat)
  const community = useStore.select((s) => !!s.config?.coach?.community && !DEMO)
  const thinking = createMemo(() => !!props.status.job())
  const waiting = createMemo(() => !!props.status.pending())

  // A new line, a job starting or ending, a proposal coming or going: the end of the thread.
  createEffect(
    () => `${lines()?.length} ${thinking()} ${waiting()}`,
    () => end?.scrollIntoView?.({ block: 'end' }),
  )

  const statusLine = () =>
    thinking() || props.status.pending()?.kind === 'ask'
      ? 'thinking…'
      : waiting()
        ? 'has a suggestion for you'
        : 'here when you need it'

  return (
    <div {...sx('narrow chat', cc.chat)}>
      <div {...sx(null, cc.hdr)}>
        <button class="iconbtn" data-back="/plan" onClick={() => nav('/plan')} aria-label="Back">
          <Icon name="chevronLeft" />
        </button>
        <div {...sx(null, cc.avatar)}>
          <Icon name="sparkles" />
        </div>
        <div {...sx(null, cc.hdrText)}>
          <h1 {...sx(null, cc.title)}>Coach</h1>
          <div {...sx(null, cc.status, thinking() && cc.statusLive)}>{statusLine()}</div>
        </div>
        <button class="iconbtn" onClick={() => coachMenu(props.chat, community())} aria-label="More">
          <Icon name="more" />
        </button>
      </div>

      <div {...sx(null, cc.msgs)}>
        <Bubble role="coach">
          Hi, I’m your Coach. I build your plan from your answers and adjust it from what you actually log. Nothing
          changes until you say so.
        </Bubble>

        <For each={lines() ?? []} keyed={(m) => m.id}>
          {(m) => <Message m={m()} S={plan()} />}
        </For>

        <Show when={props.status.job()}>{(job) => <Typing kind={job().kind} />}</Show>
        <Show when={!thinking()}>
          <Waiting status={props.status} />
        </Show>

        <div ref={(n) => (end = n)} />
      </div>

      <CoachComposer chat={props.chat} status={props.status} community={community()} />
    </div>
  )
}

/** The waiting proposal as its card. An answer to a question goes into the thread instead. */
function Waiting(props: { status: CoachStatusView }) {
  const S = useStore.select((s) => s.S)
  const kind = createMemo(() => props.status.pending()?.kind)
  const adapt = createMemo(() => {
    const p = props.status.pending()
    return p?.kind === 'adapt' ? p : null
  })
  // As the cards read it, worked out again only when the proposal itself changes.
  const proposal = createMemo(() => {
    const p = props.status.pending()
    return p ? proposalOf(p) : {}
  })
  return (
    <Switch>
      <Match when={adapt()}>
        {(p) => (
          <div {...sx(null, cc.msg, cc.msgCoach)} style={WIDE}>
            <AdaptProposal p={p()} onDone={() => void props.status.refresh()} />
          </div>
        )}
      </Match>
      <Match when={kind() === 'create'}>
        <PlanCard p={proposal()} S={S()} refresh={props.status.refresh} />
      </Match>
      <Match when={kind() === 'debrief'}>
        <DebriefCard p={proposal()} S={S()} refresh={props.status.refresh} />
      </Match>
      <Match when={kind() !== 'ask' && props.status.pending()}>
        <ReviewCard p={proposal()} S={S()} refresh={props.status.refresh} />
      </Match>
    </Switch>
  )
}
