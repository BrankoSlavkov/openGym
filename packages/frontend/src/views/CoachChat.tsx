// The conversation with the Coach.
//
// Everything the Coach does happens here: your answers as the opening message, a typing
// bubble while a job runs (with how long it usually takes), the plan or the suggestions as a
// card you page through, a composer to say what to change, and one button that imports the
// result. History stays in the thread — come back any time, ask for a review, refine again.
//
// The thread is `S.coach.chat` (small, synced) plus whatever is live right now from the
// status poll: a running job or a pending proposal. Nothing about the proposal is copied into
// the chat until a decision is made about it, so two devices can never disagree on what is
// pending. Once decided, the chat line carries a `ref` into `S.coach.log`, where the whole
// proposal — every change, accepted or not, the notes, the evidence — is kept, so saying yes
// or no never makes it disappear. Turning the Coach off is the admin's decision, not a control
// on this screen.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { DEMO } from '../lib/demo.ts'
import { hasConsent, emptyCoach, appendChat, revertLast } from '../lib/coach.ts'
import { AdaptProposal } from '../components/WorkoutCoachSheet.tsx'
import {
  useCoachStatus,
  requestReview,
  requestDebrief,
  requestPlan,
  refinePlan,
  askCoach,
  JOB_ERRORS,
  isDeclined,
} from '../lib/coach-api.ts'
import { useCoachGate } from '../lib/use-coach-gate.ts'
import { confirmSheet } from '../sheets.tsx'
import { requestErrorText } from '../lib/request-error.ts'
import Icon from '../components/Icon.tsx'
import { sx } from '../lib/sx.ts'
import { styles as cc } from './CoachChat.styles.ts'
import { proposalOf, intakeOf } from './coach-chat/proposal-data.ts'
import { useCoachReplies } from './coach-chat/use-coach-replies.ts'
import Bubble from './coach-chat/Bubble.tsx'
import Message from './coach-chat/Message.tsx'
import Typing from './coach-chat/Typing.tsx'
import PlanCard from './coach-chat/PlanCard.tsx'
import ReviewCard from './coach-chat/ReviewCard.tsx'
import DebriefCard from './coach-chat/DebriefCard.tsx'
import HistorySheet from './coach-chat/HistorySheet.tsx'
import CohortSheet from './coach-chat/CohortSheet.tsx'
import RoutinePicker from './coach-chat/RoutinePicker.tsx'
import CoachMenu from './coach-chat/CoachMenu.tsx'
import CoachComposer from './coach-chat/CoachComposer.tsx'
import type { Routine } from '../lib/domain-types.ts'

// The cards, sheets and helpers of the chat live in ./coach-chat/, one per file.

export default function CoachChat() {
  const nav = useNavigate()
  const S = useStore((s) => s.S)

  const config = useStore((s) => s.config)
  const update = useStore((s) => s.update)
  const storeReady = useStore((s) => s.ready)
  const toast = useUI((s) => s.toast)
  const openSheet = useUI((s) => s.openSheet)
  // Before the status poll: it only runs where there is a Coach to ask (see useCoachStatus).
  const gate = useCoachGate()
  const { job, pending, cap, loading, lastError, last, refresh, maxMessageLen } = useCoachStatus(gate.ok)
  // The waiting proposal as the cards read it, built once per poll answer (the cards memoise on it).
  const proposal = useMemo(() => (pending ? proposalOf(pending) : null), [pending])
  const [text, setText] = useState('')
  // The message box opened into a tall editor (components/ChatInput.tsx); closed again on send.
  const [expanded, setExpanded] = useState(false)
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  const ok = gate.ok
  const ready = ok && hasConsent(S) && !!S.coach?.profile
  // Not before the store has loaded: a cold start straight on #/coach would otherwise read an
  // empty state, decide there is no consent, and bounce a consenting user into the intake. Nor
  // before the server said for this session whether it has a Coach (lib/use-coach-gate.js).
  useEffect(() => {
    if (!storeReady || !gate.known) return
    if (!ok) nav('/home', { replace: true })
    else if (!ready) nav('/coach/intake', { replace: true })
  }, [storeReady, gate.known, ok, ready])

  useCoachReplies({ job, pending, loading, lastError, last, refresh, update })

  useEffect(() => {
    const end = endRef.current
    if (end && typeof end.scrollIntoView === 'function') end.scrollIntoView({ block: 'end' })
  }, [S.coach?.chat?.length, !!job, !!pending])

  if (!ready) return null
  const coach = S.coach || emptyCoach()
  const community = !!config?.coach?.community && !DEMO

  const send = async () => {
    const msg = text.trim()
    if (!msg || busy) return
    setBusy(true)
    try {
      // A message about a proposed plan refines it. With no plan at all — the first attempt
      // failed, or nothing was ever built — the message asks for one; a review would only
      // answer that there is no workout to look at, which is how people got stuck. Anything else
      // is a question, answered in words (`ask`): "how long should I rest?" is not a request to
      // review the whole plan. A review is the chip and the menu's, as it always was.
      if (pending?.kind === 'create' || !(S.routines || []).length) await refinePlan(msg)
      else await askCoach(msg)
      update((s) => {
        appendChat(s, { role: 'user', kind: 'text', text: msg })
      })
      setText('')
      setExpanded(false)
      void refresh()
    } catch (e) {
      // A server that refuses the job says so in English, with its class beside it: the class
      // picks the translated line. One with no line here ('shared') keeps the server's words.
      // "Not now" on the data-sharing question is an answer, not a failure: the text stays put.
      if (!isDeclined(e)) toast(requestErrorText(e, JOB_ERRORS, 'Could not ask the Coach'))
    }
    setBusy(false)
  }

  const ask = async (fn: () => Promise<unknown>, line: string) => {
    setBusy(true)
    try {
      await fn()
      update((s) => {
        appendChat(s, { role: 'user', kind: 'text', text: line })
      })
      void refresh()
    } catch (e) {
      if (!isDeclined(e)) toast(requestErrorText(e, JOB_ERRORS, 'Could not ask the Coach'))
    }
    setBusy(false)
  }
  const askReview = () => ask(() => requestReview(''), 'Have a look at my training and tell me what you would change.')
  const lastWorkout = (S.workouts || []).filter((w) => w && w.d).at(-1) || null
  const askDebrief = () =>
    ask(
      () => requestDebrief(lastWorkout?.id || null),
      lastWorkout?.name ? `How did my ${lastWorkout.name} session go?` : 'How did my last workout go?',
    )
  const askNewPlan = () => ask(() => requestPlan(intakeOf(coach.profile)), 'Build me a fresh plan from my answers.')
  const askImprove = (r: Routine) =>
    ask(
      () =>
        requestReview(
          `Focus only on my routine “${r.name}”. Improve it: exercise choice, order, sets and reps, rep ranges, progression. Leave the other routines alone.`,
        ),
      `Improve my routine “${r.name}”.`,
    )

  const pickRoutine = () => openSheet((close) => <RoutinePicker S={S} close={close} askImprove={askImprove} />)

  const showHistory = () => openSheet((close) => <HistorySheet S={S} close={close} openSheet={openSheet} />)
  const showCohort = () => openSheet(() => <CohortSheet S={S} toast={toast} />)

  const idle = !job && !pending
  const menu = () =>
    openSheet((close) => (
      <CoachMenu
        close={close}
        S={S}
        coach={coach}
        idle={idle}
        lastWorkout={lastWorkout}
        community={community}
        openSheet={openSheet}
        update={update}
        askReview={askReview}
        askDebrief={askDebrief}
        askNewPlan={askNewPlan}
        pickRoutine={pickRoutine}
        showCohort={showCohort}
        showHistory={showHistory}
        doRevert={doRevert}
      />
    ))

  const doRevert = () =>
    confirmSheet({
      title: 'Undo the last Coach changes?',
      message:
        'Your plan goes back to how it was before you accepted them. Workouts you have logged since are untouched.',
      confirmText: 'Undo',
      onConfirm: () => {
        let ok = false
        update((s) => {
          ok = revertLast(s)
          if (ok)
            appendChat(s, {
              role: 'coach',
              kind: 'reverted',
              text: 'Done! Your plan is back to how it was before my last changes.',
            })
        })
        toast(ok ? 'Plan restored' : 'Nothing to undo')
      },
    })

  const status =
    job || pending?.kind === 'ask' ? 'thinking…' : pending ? 'has a suggestion for you' : 'here when you need it'
  const placeholder =
    pending?.kind === 'create' ? 'What should change?' : job ? 'Coach is thinking…' : 'Message the Coach…'

  return (
    <div {...sx('narrow chat', cc.chat)}>
      <div {...sx(null, cc.hdr)}>
        <button className="iconbtn" data-back="/plan" onClick={() => nav('/plan')} aria-label="Back">
          <Icon name="chevronLeft" />
        </button>
        <div {...sx(null, cc.avatar)}>
          <Icon name="sparkles" />
        </div>
        <div {...sx(null, cc.hdrText)}>
          <h1 {...sx(null, cc.title)}>Coach</h1>
          <div {...sx(null, cc.status, job && cc.statusLive)}>{status}</div>
        </div>
        <button className="iconbtn" onClick={menu} aria-label="More">
          <Icon name="more" />
        </button>
      </div>

      <div {...sx(null, cc.msgs)}>
        <Bubble role="coach">
          Hi, I’m your Coach. I build your plan from your answers and adjust it from what you actually log. Nothing
          changes until you say so.
        </Bubble>

        {(coach.chat || []).map((m) => (
          <Message key={m.id} m={m} S={S} profile={coach.profile} openSheet={openSheet} />
        ))}

        {job && <Typing S={S} kind={job.kind} config={config} />}

        {pending && !job && pending.kind === 'adapt' && (
          <div {...sx(null, cc.msg, cc.msgCoach)} style={{ maxWidth: '100%', width: '100%' }}>
            <AdaptProposal p={pending} onDone={refresh} />
          </div>
        )}
        {pending &&
          !job &&
          pending.kind !== 'ask' &&
          pending.kind !== 'adapt' &&
          (pending.kind === 'create' ? (
            <PlanCard p={proposal ?? {}} S={S} update={update} toast={toast} nav={nav} refresh={refresh} />
          ) : pending.kind === 'debrief' ? (
            <DebriefCard p={proposal ?? {}} S={S} update={update} toast={toast} refresh={refresh} />
          ) : (
            <ReviewCard p={proposal ?? {}} S={S} update={update} toast={toast} refresh={refresh} />
          ))}

        <div ref={endRef} />
      </div>

      <CoachComposer
        S={S}
        job={job}
        cap={cap}
        maxMessageLen={maxMessageLen}
        idle={idle}
        busy={busy}
        lastWorkout={lastWorkout}
        community={community}
        askReview={askReview}
        askDebrief={askDebrief}
        pickRoutine={pickRoutine}
        showCohort={showCohort}
        text={text}
        setText={setText}
        send={send}
        placeholder={placeholder}
        expanded={expanded}
        setExpanded={setExpanded}
      />
    </div>
  )
}
