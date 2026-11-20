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
import * as stylex from '@stylexjs/stylex'
import { useNavigate } from '../router/hooks.tsx'
import { closeThenNav } from '../lib/nav.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtDate, fmtNum, fmtChatTimestamp, DAYS, weekOrder, weekStartOf, isoOf } from '../lib/format.ts'
import { exLine } from '../lib/history.ts'
import { speedUnitOf } from '../lib/speed.ts'
import { DEMO } from '../lib/demo.ts'

import { scheduleModeOf } from '../lib/rotation.ts'
import ChatInput from '../components/ChatInput.tsx'
import {
  hasConsent,
  emptyCoach,
  appendChat,
  recordTiming,
  estimateMs,
  profileLines,
  markStale,
  applicable,
  applyChangeSet,
  applyCreatedPlan,
  recordDismissal,
  recordDebrief,
  logEntry,
  changeTitle,
  changeValues,
  changeMeaning,
  exName,
  canRevert,
  revertLast,
} from '../lib/coach.ts'
import { AdaptProposal, adaptTitle } from '../components/WorkoutCoachSheet.tsx'
import { insightsFor, sessionInsights } from '../lib/coach-insights.ts'
import {
  useCoachStatus,
  requestReview,
  requestDebrief,
  requestPlan,
  refinePlan,
  askCoach,
  resolvePending,
  cohortStats,
  setCohortShare,
  jobErrorText,
  awaitedJob,
  settleAwaited,
  JOB_ERRORS,
  ensureAiConsent,
  isDeclined,
} from '../lib/coach-api.ts'
import { AiConsentSection } from '../components/CoachConsentSheet.tsx'
import { ActionCards, Sources } from '../components/CoachActions.tsx'
import { CoachSeesSection } from '../components/CoachSees.tsx'
import { useCoachGate } from '../lib/use-coach-gate.ts'
import { confirmSheet } from '../sheets.tsx'
import { EXIDX, isCustomEx } from '../lib/exercises.ts'
import { requestErrorText } from '../lib/request-error.ts'
import type { CoachLiveStatus } from '../lib/coach-api.ts'
import type { DateWindow } from '../lib/coach-insights.ts'
import type { BundleRoutine, BundleSlot, CoachProposalLike, PlanBundle, ReviewChange } from '../lib/coach.ts'
import type { ReactNode } from 'react'
import type {
  CoachChatLine,
  CoachLogEntry,
  CoachNamespace,
  CoachProfile,
  EntryTarget,
  Routine,
} from '../lib/domain-types.ts'
import type { AdaptChange } from '../lib/coach-adapt.ts'
import type { DemoCohort } from '../lib/coach-demo.ts'
import type { CoachCohort } from '../generated/models/index.ts'
import type { ProfileState } from '../store/useStore.ts'
import type { NavigateFn } from '../router/hooks.tsx'
// The Coach names exercises in English, title-cased by its CSS: your own keep the casing you typed.
const typed = (id: string | null | undefined) => (id && isCustomEx(EXIDX[id]) ? ' nocap' : '')
import { activeProfile } from '../lib/equipment.ts'
import { NotHereButton } from '../components/MachinePicker.tsx'
import Icon from '../components/Icon.tsx'
import { glyphOf } from '../lib/glyphs.ts'
import LineChart from '../components/LineChart.tsx'
import { Button, Check, Switch, Section, Row, SelectRow } from '../components/ui.tsx'
import { sx } from '../lib/sx.ts'
import { bubble, pcard, recapState } from '../coach.styles.ts'
import { styles as cc } from './CoachChat.styles.ts'

type Update = (mut: (s: ProfileState) => void) => void
type Toast = (msg: string) => void
type OpenSheet = ReturnType<typeof useUI.getState>['openSheet']
type AppConfig = ReturnType<typeof useStore.getState>['config']
/** What a proposal card gets: the proposal, the profile and the ways to change it. */
interface CardProps {
  p: CoachProposalLike
  S: ProfileState
  update: Update
  toast: Toast
  refresh: () => unknown
}

// The waiting proposal arrives as the server (or the demo) wrote it. The cards read it as
// CoachProposalLike; anything malformed is carried over as an empty type or routine, which
// validateProposal (lib/coach.ts) still refuses, exactly as it refused the original.
const isObject = (v: unknown): v is object => !!v && typeof v === 'object'
const reviewChangesOf = (changes: unknown): ReviewChange[] | undefined =>
  Array.isArray(changes)
    ? changes.map((c: unknown) => {
        const o = isObject(c) ? c : {}
        return {
          ...o,
          id: 'id' in o && typeof o.id === 'string' ? o.id : '',
          type: 'type' in o && typeof o.type === 'string' ? o.type : '',
        }
      })
    : undefined
const bundleOf = (b: unknown): PlanBundle | undefined => {
  if (!b) return undefined
  if (!isObject(b)) return { routines: [] }
  const list = 'routines' in b && Array.isArray(b.routines) ? b.routines : []
  const routines = list.map((r: unknown) => {
    const o = isObject(r) ? r : {}
    return { ...o, ex: 'ex' in o && Array.isArray(o.ex) ? o.ex : [] }
  })
  return { ...b, routines }
}
// A plan slot's numbers as exLine reads them: the bundle slot carries the same fields as a
// routine slot, plus the Coach's own words, which are left out.
const slotCfgOf = (e: BundleSlot): EntryTarget => {
  const { why: _why, note: _note, subs: _subs, name: _name, ...cfg } = e
  return cfg
}
// The exercise an add or swap suggestion names (its `after.id`), when the library knows it.
const exOfAfter = (c: ReviewChange) => {
  const a = c.after
  return isObject(a) && 'id' in a && typeof a.id === 'string' ? EXIDX[a.id] : undefined
}
// Which session a debrief read: its id, name and day, as far as the proposal says.
const debriefWorkoutOf = (w: unknown): { id?: string; name?: string; d?: string } => {
  const o = isObject(w) ? w : {}
  const text = (k: string) => {
    const v = k in o ? Object.getOwnPropertyDescriptor(o, k)?.value : undefined
    return typeof v === 'string' ? v : undefined
  }
  return { id: text('id'), name: text('name'), d: text('d') }
}
// ---- the Coach's log, read back (S.coach.log entries are stored JSON, typed loosely) ----
const fieldOf = (o: object, k: string): unknown => (k in o ? Object.getOwnPropertyDescriptor(o, k)?.value : undefined)
const strOf = (v: unknown) => (typeof v === 'string' ? v : undefined)
const numOf = (v: unknown) => (typeof v === 'number' ? v : undefined)
const strsOf = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined)
/** A decision of a logged review or adapt: the change as it was, and what became of it. */
type LoggedDecision = ReviewChange & Omit<AdaptChange, 'before'>
const decisionOf = (d: unknown): LoggedDecision => {
  const o = isObject(d) ? d : {}
  const target = fieldOf(o, 'target')
  return {
    id: strOf(fieldOf(o, 'id')) ?? '',
    type: strOf(fieldOf(o, 'type')) ?? '',
    why: strOf(fieldOf(o, 'why')),
    target: isObject(target) ? target : null,
    before: fieldOf(o, 'before'),
    after: fieldOf(o, 'after'),
    routineName: strOf(fieldOf(o, 'routineName')) ?? null,
    status: strOf(fieldOf(o, 'status')),
    entry: numOf(fieldOf(o, 'entry')),
    exId: strOf(fieldOf(o, 'exId')),
    name: strOf(fieldOf(o, 'name')),
    to: strOf(fieldOf(o, 'to')),
    toName: strOf(fieldOf(o, 'toName')),
    reps: numOf(fieldOf(o, 'reps')),
    weight: numOf(fieldOf(o, 'weight')),
    sets: numOf(fieldOf(o, 'sets')),
    sec: numOf(fieldOf(o, 'sec')),
    pct: numOf(fieldOf(o, 'pct')),
    rest: numOf(fieldOf(o, 'rest')),
    place: strOf(fieldOf(o, 'place')),
  }
}
/** A log entry as the recap and the detail sheet read it. */
interface LogView {
  id: string
  kind: string | undefined
  at: number | undefined
  summary: string | undefined
  decisions: LoggedDecision[]
  dismissed: boolean
  bundle: PlanBundle | undefined
  workout: { id?: string; name?: string; d?: string }
  score: number | undefined
  evidence: (DateWindow & { sessions?: number }) | undefined
  notes: string[] | undefined
  highlights: string[] | undefined
  watch: string[] | undefined
  nextTime: string[] | undefined
  rotation: boolean
  scheduled: boolean
  iteration: number
}
const logViewOf = (e: CoachLogEntry): LogView => {
  const ev = e.evidence
  return {
    id: e.id,
    kind: e.kind,
    at: e.at,
    summary: e.summary,
    decisions: Array.isArray(e.decisions) ? e.decisions.map(decisionOf) : [],
    dismissed: !!e.dismissed,
    bundle: bundleOf(e.bundle),
    workout: debriefWorkoutOf(e.workout),
    score: numOf(e.score),
    evidence: isObject(ev)
      ? {
          from: strOf(fieldOf(ev, 'from')),
          to: strOf(fieldOf(ev, 'to')),
          sessions: numOf(fieldOf(ev, 'sessions')),
        }
      : undefined,
    notes: strsOf(e.notes),
    highlights: strsOf(e.highlights),
    watch: strsOf(e.watch),
    nextTime: strsOf(e.nextTime),
    rotation: !!e.rotation,
    scheduled: !!e.scheduled,
    iteration: numOf(e.iteration) ?? 0,
  }
}

/** The cohort comparison, from the server or the demo. */
type CohortView = CoachCohort | DemoCohort | { ok: false; sharing?: undefined; people?: undefined }
/** The waiting proposal (as the status poll hands it over) in the shape the cards read. */
const proposalOf = (p: NonNullable<CoachLiveStatus['pending']>): CoachProposalLike => ({
  ...p,
  changes: reviewChangesOf(p.changes),
  bundle: bundleOf(p.bundle),
})

// The intake answers as the plan request takes them: a missing answer, never a null one.
const intakeOf = (p: CoachProfile | null | undefined) => ({
  ...(p || {}),
  goal: p?.goal ?? undefined,
  experience: p?.experience ?? undefined,
})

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
  const prevJob = useRef<CoachLiveStatus['job']>(null)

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

  // A job that ends is either a proposal, "nothing to change", or a failure. The server tells
  // the client none of that directly — the job simply stops appearing — so the transition is
  // read here, once, and written into the thread as the Coach's reply. Two ways to see it end:
  // the job was seen running and is now gone, or the run this app started (its id came back
  // from the start request) is already the server's last outcome — a provider that refuses the
  // connection fails the run before the first status poll, and it is never seen running at all.
  useEffect(() => {
    if (loading) return
    const was = prevJob.current
    prevJob.current = job
    if (job) return
    const mine = awaitedJob()
    const endedUnseen = !was && !!mine && last?.id === mine
    if (!was && !endedUnseen) return
    settleAwaited(was ? was.id : mine)
    const ms = was?.startedAt ? Date.now() - was.startedAt : 0
    update((s) => {
      // A run that ended unseen has no duration worth learning from.
      if (was) recordTiming(s, ms)
      // A proposal already applied or discarded was settled on another device (#779): its reply is
      // in that device's thread, which syncs here. "Nothing I would change" would be wrong.
      const settled = last?.outcome === 'applied' || last?.outcome === 'dismissed' || last?.outcome === 'ready'
      if (!pending && !settled) {
        const errorObj = typeof lastError === 'object' ? lastError : null
        const cls = errorObj?.errorClass || (last?.outcome === 'failed' ? last.errorClass || 'internal' : null)
        appendChat(
          s,
          cls
            ? // The server's own line for the class rides along on `last` (api/coach/jobs.js): a
              // failure it sorts by cause says which cause, even in a build that has no translated
              // line for that class yet.
              { role: 'coach', kind: 'error', text: jobErrorText(cls, errorObj?.detail, last?.message) }
            : {
                role: 'coach',
                kind: 'nochange',
                text: last?.reading
                  ? last.reading
                  : 'I looked through everything and there is nothing I would change right now. Keep it up, and ask me again after a few more sessions.',
              },
        )
      }
    })
  }, [job, pending, loading, last?.id])

  // An answer to a question (an `ask` job) has nothing to decide: it goes into the thread as the
  // Coach's reply, once — `pid` names the job it answers, so a second render or a poll that still
  // shows it pending cannot write it twice — and the server is told it was read.
  useEffect(() => {
    if (!pending || pending.kind !== 'ask' || job) return
    update((s) => {
      if ((s.coach?.chat || []).some((m) => m.pid === pending.id)) return
      // What it offered to do and the pages it read ride on the line (components/CoachActions.jsx).
      appendChat(s, {
        role: 'coach',
        kind: 'text',
        text: strOf(pending.answer) ?? '',
        pid: typeof pending.id === 'string' ? pending.id : undefined,
        ...(Array.isArray(pending.actions) && pending.actions.length ? { actions: pending.actions.slice(0, 6) } : {}),
        ...(Array.isArray(pending.sources) && pending.sources.length ? { sources: pending.sources.slice(0, 8) } : {}),
      })
    })
    resolvePending({ accepted: ['ask'] })
      .catch(() => {})
      .finally(() => refresh())
  }, [pending?.id, !!job])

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

  const pickRoutine = () =>
    openSheet((close) => (
      <div {...stylex.props(cc.menu)}>
        <h3>Improve which routine?</h3>
        <div className="sect-b">
          {(S.routines || []).map((r) => (
            <Row
              key={r.id}
              icon={glyphOf(r.emoji)}
              iconTint="var(--acc)"
              title={r.name}
              subtitle={
                (r.ex || []).length === 1 ? `${(r.ex || []).length} exercise` : `${(r.ex || []).length} exercises`
              }
              accessory="chevron"
              onClick={() => {
                close()
                void askImprove(r)
              }}
            />
          ))}
          {!(S.routines || []).length && (
            <div {...sx(null, cc.empty)}>You don’t have any routines yet. Ask the Coach for a plan first.</div>
          )}
        </div>
        <div style={{ height: 10 }} />
      </div>
    ))

  const showHistory = () => openSheet((close) => <HistorySheet S={S} close={close} openSheet={openSheet} />)
  const showCohort = () => openSheet(() => <CohortSheet S={S} toast={toast} />)

  const idle = !job && !pending
  const menu = () =>
    openSheet((close) => (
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
    </div>
  )
}

/* ---------------------------------- bubbles ---------------------------------- */

interface BubbleProps {
  role: string
  kind?: string
  at?: number
  children: ReactNode
}

function Bubble({ role, kind, at, children }: BubbleProps) {
  return (
    <div {...sx(null, cc.msg, role === 'user' ? cc.msgUser : cc.msgCoach)}>
      <div {...sx(null, bubble.bub, role === 'user' ? bubble.user : bubble.coach, kind === 'error' && bubble.err)}>
        {children}
      </div>
      {at && <div {...sx(null, cc.msgTime)}>{fmtChatTimestamp(at)}</div>}
    </div>
  )
}

interface MessageProps {
  m: CoachChatLine
  S: ProfileState
  profile: CoachProfile | null | undefined
  openSheet: OpenSheet
}

function Message({ m, S, profile, openSheet }: MessageProps) {
  if (m.kind === 'intake') {
    const lines = profileLines(profile)
    return (
      <Bubble role="user" at={m.at}>
        Here is what I am working with:
        <ul {...sx(null, bubble.list)}>
          {lines.map((l, i) => (
            <li key={i} {...sx(null, bubble.item)}>
              {l}
            </li>
          ))}
        </ul>
      </Bubble>
    )
  }
  if (m.kind === 'applied' || m.kind === 'dismissed' || m.kind === 'debrief') {
    const entry = m.ref ? logEntry(S, m.ref) : null
    return (
      <div {...sx(null, cc.msg, cc.msgCoach)} style={entry ? { maxWidth: '100%', width: '100%' } : undefined}>
        {!!m.text && <div {...sx(null, bubble.bub, bubble.coach)}>{m.text}</div>}
        {entry && <Recap entry={entry} S={S} openSheet={openSheet} />}
        {m.at && <div {...sx(null, cc.msgTime)}>{fmtChatTimestamp(m.at)}</div>}
      </div>
    )
  }
  if (m.kind === 'text' && m.role === 'coach' && (m.actions?.length || m.sources?.length)) {
    return (
      <div
        {...sx(null, cc.msg, cc.msgCoach)}
        style={m.actions?.length ? { maxWidth: '100%', width: '100%' } : undefined}
      >
        <div {...sx(null, bubble.bub, bubble.coach)}>{m.text}</div>
        <ActionCards actions={m.actions} />
        <Sources list={m.sources} />
        {m.at && <div {...sx(null, cc.msgTime)}>{fmtChatTimestamp(m.at)}</div>}
      </div>
    )
  }
  if (m.kind === 'reverted' || m.kind === 'nochange' || m.kind === 'error' || m.kind === 'text') {
    return (
      <Bubble role={m.role} kind={m.kind} at={m.at}>
        {m.text}
      </Bubble>
    )
  }
  return null
}

function Typing({
  S,
  kind,
  config,
}: {
  S: ProfileState
  kind: string | undefined
  config: AppConfig | null | undefined
}) {
  const ms = estimateMs(S)
  // "Local": the server's OpenAI-compatible endpoint — /api/config names the provider, and a
  // model on the owner's box is nothing like a cloud API.
  const local = config?.coach?.provider === 'compatible'
  let eta: string
  if (ms) {
    const min = Math.round(ms / 60000)
    eta = min < 1 ? 'Usually under a minute.' : `Usually about ${min} min.`
  } else {
    // Until a job has been measured, "a minute or two" is a cloud number — say nothing for a
    // local model rather than something wrong; the next line already warns it takes longer.
    eta = local ? '' : 'This usually takes a minute or two.'
  }
  const doing =
    kind === 'create'
      ? 'Building your plan…'
      : kind === 'debrief'
        ? 'Looking at that session…'
        : kind === 'ask'
          ? 'Thinking about your question…'
          : kind === 'adapt'
            ? 'Looking at your workout…'
            : 'Reading your training…'
  return (
    <div {...sx(null, cc.msg, cc.msgCoach)}>
      <div {...sx('typing', bubble.bub, bubble.coach, bubble.typing)}>
        <i {...sx(null, bubble.typingDot)} />
        <i {...sx(null, bubble.typingDot, bubble.typingDot2)} />
        <i {...sx(null, bubble.typingDot, bubble.typingDot3)} />
      </div>
      <div {...sx(null, cc.typingEta)}>
        {doing} {eta}
        {local ? ' ' + 'A local model can take longer.' : ''}
        {' ' + 'Feel free to leave, it keeps going.'}
      </div>
    </div>
  )
}

/* ---------------------------------- the plan ---------------------------------- */

function PlanCard({ p, S, update, toast, nav: _nav, refresh }: CardProps & { nav: NavigateFn }) {
  const b = p.bundle
  const [tab, setTab] = useState(0)
  const weekDays = useMemo(() => new Set(Object.keys(b?.week || {}).map(Number)), [b])
  // Routines asked for in the chat ("make me 3 routines") come with no week. Switched on, an empty
  // week replaced yours with rest days, so there is nothing to switch then. A rotation still takes them.
  const inRotation = scheduleModeOf(S) === 'rotation'
  const canSchedule = inRotation || weekDays.size > 0
  const [schedule, setSchedule] = useState(canSchedule)
  if (!b) return null
  const plan = { ...p, bundle: b }
  const r = b.routines[Math.min(tab, b.routines.length - 1)]

  const accept = () => {
    try {
      let n = 0
      update((s) => {
        const res = applyCreatedPlan(s, plan, { schedule: schedule && canSchedule })
        // `res.routines` is a count (plan-share.ts mergePlan), so `.length` on it was always undefined
        // and this always read the plan's own routine count; kept as it was.
        n = b.routines.length
        appendChat(s, {
          role: 'coach',
          kind: 'applied',
          ref: res.logId,
          text: res.rotation
            ? `Imported! ${n} routines are in your plan and your rotation starts over with them. See you at the next session.`
            : schedule && canSchedule
              ? `Imported! ${n} routines are in your plan and your week is set. See you at the next session.`
              : `Imported! ${n} routines are in your plan. Your week is unchanged; schedule them whenever you like.`,
        })
      })
      resolvePending({ accepted: ['plan'] }).catch(() => {})
      toast('Your plan is live')
      refresh()
    } catch (e) {
      toast(requestErrorText(e, {}, 'That proposal can’t be read.'))
    }
  }
  const discard = () =>
    confirmSheet({
      title: 'Discard this plan?',
      message: 'Nothing is saved, and you can ask again anytime.',
      confirmText: 'Discard',
      danger: true,
      onConfirm: () => {
        update((s) => {
          const ref = recordDismissal(s, p)
          appendChat(s, {
            role: 'coach',
            kind: 'dismissed',
            ref,
            text: 'Discarded. Tell me what was off and I will build a different one.',
          })
        })
        resolvePending({ dismissed: true }).catch(() => {})
        refresh()
      },
    })

  return (
    <div {...sx(null, cc.msg, cc.msgCoach)} style={{ maxWidth: '100%', width: '100%' }}>
      <div {...sx(null, pcard.card)}>
        <div {...sx(null, pcard.hd)}>
          <div {...sx(null, pcard.eyebrow)}>{(p.iteration ?? 0) > 1 ? `Revision ${p.iteration}` : 'Your plan'}</div>
          <h2 {...sx(null, pcard.h)}>{b.name || 'Coach plan'}</h2>
          {!!b.summary && <p {...sx(null, pcard.sum)}>{b.summary}</p>}
          {!!b.basedOn && (
            <p {...sx(null, pcard.sum)} style={{ fontSize: 'var(--fs-footnote)' }}>
              {strOf(b.basedOn)}
            </p>
          )}
        </div>

        <WeekStrip days={weekDays} ws={weekStartOf(S)} />

        {b.routines.length > 1 && (
          <div {...sx(null, pcard.tabs)}>
            {b.routines.map((x, i) => (
              <button
                key={x.id || i}
                {...sx(['pcard-tab', i === tab && 'on'], pcard.tab, i === tab && pcard.tabOn)}
                onClick={() => setTab(i)}
              >
                <Icon name={glyphOf(x.emoji)} />
                {x.name}
              </button>
            ))}
          </div>
        )}

        {r && <RoutineBlock r={r} unit={S.unit} speedUnit={speedUnitOf(S)} />}

        {canSchedule && (
          <div {...sx(null, pcard.row)}>
            {/* In rotation mode the plan goes into the loop, which is what Home reads (#778). */}
            {inRotation ? (
              <span className="lrow-m">
                <span className="lrow-t">Use this plan in your rotation</span>
                <span className="lrow-s">
                  Replaces the sessions in your rotation and starts it over with the first one.
                </span>
              </span>
            ) : (
              <span className="lrow-m">
                <span className="lrow-t">Use this weekly schedule</span>
                <span className="lrow-s">
                  Replaces your current week. Days this plan leaves empty become rest days.
                </span>
              </span>
            )}
            <Switch checked={schedule} onChange={setSchedule} />
          </div>
        )}
        <div {...sx(null, pcard.note)}>
          The Coach is not a doctor or a physiotherapist. If something hurts, ask a professional.
        </div>
        <div {...sx(null, pcard.ft)}>
          <Button {...sx(null, pcard.ftBtn)} variant="primary" icon="download" onClick={accept}>
            Import this plan
          </Button>
          <Button {...sx(null, pcard.ftBtn)} onClick={discard}>
            Discard
          </Button>
        </div>
      </div>
      <div {...sx(null, cc.msgTime)}>Not quite right? Say what to change below and I will revise the whole plan.</div>
    </div>
  )
}

// In the order the week is set to start on (Settings), like the Plan's own week.
const WeekStrip = ({ days, ws }: { days: Set<number>; ws: number }) => (
  <div {...sx(null, pcard.week)}>
    {weekOrder(ws).map((d) => (
      <div key={d} {...sx(['pcard-wd', days.has(d) && 'on'], pcard.wd, days.has(d) && pcard.wdOn)}>
        {DAYS[d]}
      </div>
    ))}
  </div>
)

const RoutineBlock = ({ r, unit, speedUnit }: { r: BundleRoutine; unit: string; speedUnit: string }) => (
  <div {...sx(null, pcard.rt)}>
    <div {...sx('pcard-rt-h', pcard.rtHead)}>
      <b {...sx(null, pcard.rtName)}>
        <Icon name={glyphOf(r.emoji)} />
        {r.name}
      </b>
      <span {...sx(null, pcard.rtCount)}>
        {r.ex.length === 1 ? `${r.ex.length} exercise` : `${r.ex.length} exercises`}
      </span>
    </div>
    {!!r.why && <div {...sx(null, pcard.why)}>{r.why}</div>}
    {r.ex.map((e, i) => (
      <div key={i} {...sx(null, pcard.ex)}>
        <div {...sx(null, pcard.exRow)}>
          <span {...sx(null, pcard.exName, !!typed(e.id) && pcard.ownName)}>{exName(e.id)}</span>
          <span {...sx(null, pcard.exLoad)}>{exLine(slotCfgOf(e), unit, speedUnit)}</span>
        </div>
        {!!e.why && <div {...sx(null, pcard.exWhy)}>{strOf(e.why)}</div>}
        {/* What the routine keeps (#1003): the cue shown under the exercise in every workout, and
        the backups a swap offers first. */}
        {!!e.note && (
          <div {...sx(null, pcard.exExtra)}>
            <Icon name="info" {...sx(null, pcard.exExtraIcon)} />
            {strOf(e.note)}
          </div>
        )}
        {Array.isArray(e.subs) && e.subs.length > 0 && (
          <div {...sx(null, pcard.exExtra)}>
            <Icon name="swap" {...sx(null, pcard.exExtraIcon)} />
            {`Backups: ${e.subs.map((id) => exName(typeof id === 'string' ? id : null)).join(', ')}`}
          </div>
        )}
      </div>
    ))}
  </div>
)

/* ---------------------------------- a review ---------------------------------- */

function ReviewCard({ p, S, update, toast, refresh }: CardProps) {
  const marked = useMemo(() => markStale(p, S), [p, S])
  const usable = applicable(marked)
  const [accepted, setAccepted] = useState(() => new Set(usable.map((c) => c.id)))
  const toggle = (id: string) =>
    setAccepted((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  const apply = () => {
    const ids = [...accepted].filter((id) => usable.some((c) => c.id === id))
    if (!ids.length) {
      discard()
      return
    }
    try {
      update((s) => {
        const res = applyChangeSet(s, marked, ids)
        appendChat(s, {
          role: 'coach',
          kind: 'applied',
          ref: res.logId,
          text:
            ids.length === 1
              ? `Applied ${ids.length} change to your plan.`
              : `Applied ${ids.length} changes to your plan.`,
        })
      })
      resolvePending({
        accepted: ids,
        rejected: (marked.changes || []).filter((c) => !ids.includes(c.id)).map((c) => c.id),
      }).catch(() => {})
      toast(ids.length === 1 ? `${ids.length} change applied` : `${ids.length} changes applied`)
      refresh()
    } catch (e) {
      toast(requestErrorText(e, {}, 'Could not apply those changes'))
    }
  }
  const discard = () =>
    confirmSheet({
      title: 'Dismiss these suggestions?',
      message: 'Nothing changes, and the Coach will remember you turned these down.',
      confirmText: 'Dismiss',
      danger: true,
      onConfirm: () => {
        update((s) => {
          const ref = recordDismissal(s, marked)
          appendChat(s, {
            role: 'coach',
            kind: 'dismissed',
            ref,
            text: 'Got it. I won’t suggest these again without new evidence.',
          })
        })
        resolvePending({ dismissed: true }).catch(() => {})
        refresh()
      },
    })

  return (
    <div {...sx(null, cc.msg, cc.msgCoach)} style={{ maxWidth: '100%', width: '100%' }}>
      <div {...sx(null, pcard.card)}>
        <div {...sx(null, pcard.hd)}>
          <div {...sx(null, pcard.eyebrow)}>Suggestions</div>
          <h2 {...sx(null, pcard.h)}>
            {marked.changes.length === 1
              ? `${marked.changes.length} suggestion`
              : `${marked.changes.length} suggestions`}
          </h2>
          {!!marked.summary && <p {...sx(null, pcard.sum)}>{marked.summary}</p>}
          {!!marked.evidence?.sessions && (
            <p {...sx(null, pcard.sum)} style={{ fontSize: 'var(--fs-footnote)' }}>
              {`Based on your last ${marked.evidence.sessions} sessions`}
              {marked.evidence.from ? ` · ${fmtDate(marked.evidence.from)} – ${fmtDate(marked.evidence.to)}` : ''}
            </p>
          )}
          {marked.planMoved && (
            <p {...sx(null, pcard.sum)} style={{ fontSize: 'var(--fs-footnote)', color: 'var(--yellow)' }}>
              Your plan changed since the Coach looked at it. Suggestions that no longer match are greyed out. Ask for a
              fresh review to see them again.
            </p>
          )}
        </div>

        <Insights S={S} window={marked.evidence} />

        {(marked.changes || []).map((c) => {
          const stale = c.status === 'stale'
          return (
            <ChangeRow key={c.id} c={c} S={S} stale={stale}>
              {/* A machine the gym does not have (#923): one tap takes it off the gym's list and this suggestion with it. */}
              {!stale && (c.type === 'add-exercise' || c.type === 'swap-exercise') && (
                <NotHereButton
                  profile={activeProfile(S)}
                  ex={exOfAfter(c)}
                  onDone={() => {
                    if (accepted.has(c.id)) toggle(c.id)
                  }}
                />
              )}
              {!stale && <Check checked={accepted.has(c.id)} onChange={() => toggle(c.id)} />}
            </ChangeRow>
          )
        })}

        <Notes notes={marked.notes} />

        <div {...sx(null, pcard.note)}>
          The Coach is not a doctor or a physiotherapist. If something hurts, ask a professional.
        </div>
        <div {...sx(null, pcard.ft)}>
          <Button {...sx(null, pcard.ftBtn)} variant="primary" icon="check" onClick={apply}>
            {accepted.size
              ? accepted.size === 1
                ? `Apply ${accepted.size} change`
                : `Apply ${accepted.size} changes`
              : 'Apply nothing'}
          </Button>
          <Button {...sx(null, pcard.ftBtn)} onClick={discard}>
            Dismiss all
          </Button>
        </div>
      </div>
    </div>
  )
}

interface ChangeRowProps {
  c: ReviewChange
  S: ProfileState
  stale: boolean
  badge?: ReactNode
  children?: ReactNode
}

function ChangeRow({ c, S, stale, badge, children }: ChangeRowProps) {
  const vals = changeValues(c, S)
  return (
    <div {...sx('pcard-chg', pcard.chg, stale && pcard.chgStale)}>
      <div {...sx(null, pcard.chgBody)}>
        <div {...sx(null, pcard.chgTitle, c.status === 'rejected' && pcard.chgTitleDeclined)}>
          {changeTitle(c, S)}
          {c.routineName ? (
            <span className="dim" style={{ fontWeight: 400 }}>
              {' '}
              · {c.routineName}
            </span>
          ) : null}
        </div>
        {vals && (
          <div {...sx(null, pcard.chgValues)}>
            <span className="tag">{vals.before}</span>
            <Icon name="chevronRight" style={{ fontSize: 'var(--fs-caption)', color: 'var(--label-3)' }} />
            <span className="tag acc">{vals.after}</span>
          </div>
        )}
        <div {...sx(null, pcard.chgWhy)}>{c.why}</div>
        {/* What the change means at the gym, in the app's own words (lib/coach.js changeMeaning). */}
        {changeMeaning(c) && <div {...sx('small dim', pcard.chgMeaning)}>{changeMeaning(c)}</div>}
        {stale && (
          <div {...sx(null, pcard.chgStaleNote)}>Doesn’t match your plan any more, so it can’t be applied.</div>
        )}
      </div>
      {badge}
      {children}
    </div>
  )
}

const Notes = ({ notes }: { notes: string[] | null | undefined }) =>
  !!notes?.length && (
    <div {...sx(null, pcard.notes)}>
      {notes.map((n, i) => (
        <div key={i} {...sx(null, pcard.notesRow)}>
          <Icon name="lightbulb" {...sx(null, pcard.notesIcon)} />
          {n}
        </div>
      ))}
    </div>
  )

/* ---------------------------------- insights ---------------------------------- */

const BP_LABEL: Record<string, string | undefined> = {
  back: 'Back muscles',
  cardio: 'Cardio',
  chest: 'Chest',
  'lower arms': 'Forearms',
  'lower legs': 'Calves',
  neck: 'Neck',
  shoulders: 'Shoulders',
  'upper arms': 'Arms',
  'upper legs': 'Legs',
  waist: 'Core',
  other: 'Other',
}
const bpLabel = (bp: string) => BP_LABEL[bp] || bp

/**
 * The numbers the Coach read, drawn: how much and how often, where the body weight went,
 * which lifts moved, which body parts got the work. Computed on the device for the window the
 * proposal names, so the picture under a suggestion is the evidence behind it, not decoration.
 */
interface InsightsProps {
  S: ProfileState
  window: DateWindow | null | undefined
  compact?: boolean
}

function Insights({ S, window: win, compact }: InsightsProps) {
  const ins = useMemo(() => insightsFor(S, win || {}), [S, win?.from, win?.to])
  if (!ins.sessions && !ins.bodyweight.points.length) return null
  const maxBp = ins.bodyParts[0]?.sets || 1
  const bw = ins.bodyweight
  const bwDelta = bw.delta ?? 0
  return (
    <div {...sx(null, cc.ins)}>
      <div {...sx(null, cc.tiles)}>
        <Tile v={ins.sessions} l="Sessions" />
        <Tile v={ins.minutes != null ? ins.minutes : '–'} l="Min / session" />
        <Tile v={ins.volume ? kfmt(ins.volume) : '–'} l={`Volume (${S.unit})`} />
        <Tile v={ins.sets} l="Sets" />
      </div>

      {bw.points.length > 1 && (
        <div {...sx(null, cc.block)}>
          <div {...sx(null, cc.blockHead)}>
            <span {...sx(null, cc.blockHeadFirst)}>Body weight</span>
            <span {...sx(null, cc.delta, bwDelta > 0 && cc.deltaUp, bwDelta < 0 && cc.deltaDown)}>
              {bwDelta > 0 ? '+' : ''}
              {fmtNum(bwDelta)} {S.unit}
              {bw.goal != null ? ` · ${'goal'} ${fmtNum(bw.goal)}` : ''}
            </span>
          </div>
          <div {...sx('chart', cc.chart)}>
            <LineChart points={bw.points} h={compact ? 96 : 120} unit={S.unit} goal={bw.goal} axes={!compact} />
          </div>
        </div>
      )}

      {!!ins.strength.length && (
        <div {...sx(null, cc.block)}>
          <div {...sx(null, cc.blockHead)}>
            <span {...sx(null, cc.blockHeadFirst)}>Estimated 1RM</span>
            <span {...sx('dim', cc.blockHeadLast, cc.headDim)}>first → last session</span>
          </div>
          {ins.strength.map((x) => (
            <div key={x.id} {...sx(null, cc.row)}>
              <span {...sx(null, cc.rowName, !!typed(x.id) && pcard.ownName)}>{x.name}</span>
              <span {...sx(null, cc.rowValue)}>
                <span {...sx('tag', cc.rowValueTag)}>{fmtNum(x.first)}</span>
                <Icon name="chevronRight" {...sx(null, cc.rowValueIcon)} />
                <span {...sx('tag acc', cc.rowValueTag)}>{fmtNum(x.last)}</span>
              </span>
              <span {...sx(null, cc.delta, x.delta > 0 && cc.deltaUp, x.delta < 0 && cc.deltaDown)}>
                {x.delta > 0 ? '▲' : x.delta < 0 ? '▼' : '•'} {Math.abs(x.pct)}%
              </span>
            </div>
          ))}
        </div>
      )}

      {!!ins.bodyParts.length && !compact && (
        <div {...sx(null, cc.block)}>
          <div {...sx(null, cc.blockHead)}>
            <span {...sx(null, cc.blockHeadFirst)}>Work sets by body part</span>
          </div>
          {ins.bodyParts.slice(0, 6).map((b) => (
            <div key={b.bp} {...sx(null, cc.bar)}>
              <span {...sx(null, cc.barLabel)}>{bpLabel(b.bp)}</span>
              <span {...sx(null, cc.barTrack)}>
                <i {...sx(null, cc.barFill)} style={{ width: Math.max(4, Math.round((b.sets / maxBp) * 100)) + '%' }} />
              </span>
              <span {...sx(null, cc.barValue)}>{b.sets}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
const Tile = ({ v, l }: { v: ReactNode; l: string }) => (
  <div {...sx(null, cc.tile)}>
    <div {...sx(null, cc.tileValue)}>{v}</div>
    <div {...sx(null, cc.tileLabel)}>{l}</div>
  </div>
)
const kfmt = (n: number) => (n >= 10000 ? Math.round(n / 1000) + 'k' : fmtNum(n))

/* ---------------------------------- a debrief ---------------------------------- */

/** What a debrief shows: from the waiting proposal, or a logged one. */
type DebriefData = Pick<CoachProposalLike, 'score' | 'workout' | 'highlights' | 'watch' | 'nextTime'>

function DebriefBody({ p, S }: { p: DebriefData; S: ProfileState }) {
  const w = debriefWorkoutOf(p.workout)
  const live = useMemo(() => sessionInsights(S, (S.workouts || []).find((x) => x.id === w.id) || null), [S, w.id])
  const score = p.score != null && Number.isFinite(p.score) ? Math.max(1, Math.min(10, p.score)) : null
  return (
    <>
      {score != null && (
        <div {...sx(null, cc.score)}>
          <div {...sx('deb-ring', cc.ring)} style={{ '--pct': score / 10 }}>
            <span {...sx(null, cc.ringValue)}>{score}</span>
            <small {...sx(null, cc.ringOf)}>/10</small>
          </div>
          <div {...sx(null, cc.scoreText)}>
            <b {...sx(null, cc.scoreTitle)}>{scoreWord(score)}</b>
            <span {...sx(null, cc.scoreSub)}>
              {w.name || 'Workout'}
              {w.d ? ' · ' + fmtDate(w.d) : ''}
            </span>
          </div>
        </div>
      )}
      {live && (
        <div {...sx(null, cc.ins)}>
          <div {...sx(null, cc.tiles)}>
            <Tile v={live.now.sets} l="Sets" />
            <Tile v={live.now.minutes != null ? live.now.minutes : '–'} l="Minutes" />
            <Tile v={live.now.volume ? kfmt(live.now.volume) : '–'} l={`Volume (${S.unit})`} />
            <Tile v={live.now.prs || '–'} l="PRs" />
          </div>
          {live.then && (
            <div {...sx(null, cc.cmpLine)}>
              {`vs. last ${w.name || 'session'} on ${fmtDate(live.prevDate)}:`}{' '}
              <Delta v={live.now.volume - live.then.volume} unit={S.unit} label="volume" />
              {live.now.minutes != null && live.then.minutes != null && (
                <Delta v={live.now.minutes - live.then.minutes} unit="min" label="time" />
              )}
            </div>
          )}
          {!!live.lifts.length && (
            <div {...sx(null, cc.block)}>
              <div {...sx(null, cc.blockHead)}>
                <span {...sx(null, cc.blockHeadFirst)}>Best set, estimated 1RM</span>
              </div>
              {live.lifts.slice(0, 6).map((x) => (
                <div key={x.id} {...sx(null, cc.row)}>
                  <span {...sx(null, cc.rowName, !!typed(x.id) && pcard.ownName)}>
                    {x.name} <span {...sx('dim', cc.rowNameDim)}>{`${fmtNum(x.w)}×${x.r}`}</span>
                  </span>
                  <span {...sx(null, cc.rowValue)}>
                    <span {...sx('tag acc', cc.rowValueTag)}>{fmtNum(x.est)}</span>
                  </span>
                  {x.prev != null && (
                    <span {...sx(null, cc.delta, x.est > x.prev && cc.deltaUp, x.est < x.prev && cc.deltaDown)}>
                      {x.est > x.prev ? '▲' : x.est < x.prev ? '▼' : '•'} {fmtNum(Math.abs(x.est - x.prev))}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <DebriefList icon="checkCircle" tint="var(--green)" title="What went well" items={p.highlights} />
      <DebriefList icon="warning" tint="var(--yellow)" title="Worth watching" items={p.watch} />
      <DebriefList icon="arrowUp" tint="var(--acc)" title="Next time" items={p.nextTime} />
    </>
  )
}
const Delta = ({ v, unit, label }: { v: number; unit: string; label: string }) => (
  <span {...sx(null, cc.delta, v > 0 && cc.deltaUp, v < 0 && cc.deltaDown)}>
    {v > 0 ? '+' : ''}
    {fmtNum(v)} {unit} {label}
  </span>
)
const DebriefList = ({
  icon,
  tint,
  title,
  items,
}: {
  icon: string
  tint: string
  title: string
  items: string[] | undefined
}) =>
  !!items?.length && (
    <div {...sx(null, cc.list)}>
      <div {...sx(null, cc.listHead)} style={{ color: tint }}>
        <Icon name={icon} {...sx(null, cc.listHeadIcon)} />
        {title}
      </div>
      {items.map((x, i) => (
        <div key={i} {...sx(null, cc.item)}>
          {x}
        </div>
      ))}
    </div>
  )
const scoreWord = (s: number) =>
  s >= 9 ? 'Excellent session' : s >= 7 ? 'Good session' : s >= 5 ? 'Solid session' : 'Tough session'

function DebriefCard({ p, S, update, toast, refresh }: CardProps) {
  const done = () => {
    update((s) => {
      const ref = recordDebrief(s, p)
      appendChat(s, { role: 'coach', kind: 'debrief', ref, text: '' })
    })
    resolvePending({ accepted: ['debrief'] }).catch(() => {})
    toast('Kept in your Coach history')
    refresh()
  }
  return (
    <div {...sx(null, cc.msg, cc.msgCoach)} style={{ maxWidth: '100%', width: '100%' }}>
      <div {...sx(null, pcard.card)}>
        <div {...sx(null, pcard.hd)}>
          <div {...sx(null, pcard.eyebrow)}>Workout debrief</div>
          <h2 {...sx(null, pcard.h)}>{debriefWorkoutOf(p.workout).name || 'Your last workout'}</h2>
          {!!p.summary && <p {...sx(null, pcard.sum)}>{p.summary}</p>}
        </div>
        <DebriefBody p={p} S={S} />
        <div {...sx(null, pcard.ft)}>
          <Button {...sx(null, pcard.ftBtn)} variant="primary" icon="check" onClick={done}>
            Got it
          </Button>
        </div>
      </div>
      <div {...sx(null, cc.msgTime)}>Want changes to the plan from this? Ask for a review below.</div>
    </div>
  )
}

/* ---------------------------------- what was decided ---------------------------------- */

/** A decided proposal, folded: one line of what it was and what you did, and a way back in. */
function Recap({ entry: logged, S, openSheet }: { entry: CoachLogEntry; S: ProfileState; openSheet: OpenSheet }) {
  const entry = logViewOf(logged)
  const open = () => openSheet(() => <ProposalDetail entry={logged} S={S} />)
  const decisions = entry.decisions
  const acc = decisions.filter((d) => d.status === 'accepted').length
  const rej = decisions.length - acc
  const kind = entry.kind
  const eyebrow =
    kind === 'create'
      ? 'Plan'
      : kind === 'debrief'
        ? 'Workout debrief'
        : kind === 'adapt'
          ? 'For this workout'
          : 'Suggestions'
  const state: { cls: 'yes' | 'no' | 'mix'; text: string } | null =
    kind === 'debrief'
      ? null
      : entry.dismissed
        ? { cls: 'no', text: 'Declined' }
        : kind === 'create'
          ? { cls: 'yes', text: 'Imported' }
          : rej
            ? { cls: 'mix', text: `${acc} accepted · ${rej} declined` }
            : { cls: 'yes', text: `${acc} accepted` }
  const title =
    kind === 'create'
      ? entry.bundle?.name || 'Coach plan'
      : kind === 'debrief'
        ? (entry.workout.name || 'Workout') + (entry.score != null ? ` · ${entry.score}/10` : '')
        : decisions.length === 1
          ? `${decisions.length} suggestion`
          : `${decisions.length} suggestions`
  return (
    <button {...sx('recap', cc.recap)} onClick={open}>
      <div {...sx(null, cc.recapTop)}>
        <span {...sx(null, pcard.eyebrow, cc.recapEyebrow)}>{eyebrow}</span>
        {state && <span {...sx(null, recapState.base, recapState[state.cls])}>{state.text}</span>}
      </div>
      <div {...sx(null, cc.recapTitle)}>{title}</div>
      {!!entry.summary && <div {...sx(null, cc.recapSum)}>{entry.summary}</div>}
      {kind === 'review' && !!decisions.length && (
        <div {...sx(null, cc.recapChips)}>
          {decisions.slice(0, 4).map((d) => (
            <span
              key={d.id}
              {...sx(
                ['recap-chip', d.status === 'accepted' ? 'yes' : 'no'],
                cc.recapChip,
                d.status !== 'accepted' && cc.recapChipNo,
              )}
            >
              <Icon
                name={d.status === 'accepted' ? 'check' : 'xmark'}
                {...sx(null, cc.recapChipIcon, d.status === 'accepted' ? cc.recapChipIconYes : cc.recapChipIconNo)}
              />
              {changeTitle(d, S)}
            </span>
          ))}
          {decisions.length > 4 && <span {...sx('recap-chip', cc.recapChip)}>+{decisions.length - 4}</span>}
        </div>
      )}
      <div {...sx(null, cc.recapMore)}>
        Show everything
        <Icon name="chevronRight" {...sx(null, cc.recapMoreIcon)} />
      </div>
    </button>
  )
}

/** The whole proposal, as it was, read-only. */
function ProposalDetail({ entry: logged, S }: { entry: CoachLogEntry; S: ProfileState }) {
  const entry = logViewOf(logged)
  const [tab, setTab] = useState(0)
  const kind = entry.kind
  const b = entry.bundle
  const r = b?.routines?.[Math.min(tab, (b?.routines?.length || 1) - 1)]
  const weekDays = useMemo(() => new Set(Object.keys(b?.week || {}).map(Number)), [b])
  return (
    <div {...stylex.props(pcard.detail)}>
      <div {...sx(null, pcard.hd)} style={{ paddingInline: 0 }}>
        <div {...sx(null, pcard.eyebrow)}>
          {kind === 'create'
            ? 'Plan'
            : kind === 'debrief'
              ? 'Workout debrief'
              : kind === 'adapt'
                ? 'For this workout'
                : 'Suggestions'}{' '}
          · {fmtDate(isoOf(new Date(entry.at ?? 0)))}
        </div>
        <h2 {...sx(null, pcard.h)}>
          {kind === 'create'
            ? b?.name || 'Coach plan'
            : kind === 'debrief'
              ? entry.workout.name || 'Workout'
              : entry.decisions.length === 1
                ? `${entry.decisions.length} suggestion`
                : `${entry.decisions.length} suggestions`}
        </h2>
        {!!entry.summary && <p {...sx(null, pcard.sum)}>{entry.summary}</p>}
        {entry.dismissed && (
          <p {...sx(null, pcard.sum)} style={{ color: 'var(--red)' }}>
            You declined this.
          </p>
        )}
        {!!entry.evidence?.sessions && (
          <p {...sx(null, pcard.sum)} style={{ fontSize: 'var(--fs-footnote)' }}>
            {`Based on your last ${entry.evidence.sessions} sessions`}
            {entry.evidence.from ? ` · ${fmtDate(entry.evidence.from)} – ${fmtDate(entry.evidence.to)}` : ''}
          </p>
        )}
      </div>

      {kind === 'review' && (
        <>
          <Insights S={S} window={entry.evidence} />
          {entry.decisions.map((d) => (
            <ChangeRow
              key={d.id}
              c={d}
              S={S}
              stale={d.status === 'stale'}
              badge={
                <span
                  {...sx(
                    null,
                    recapState.base,
                    d.status === 'accepted' ? recapState.yes : recapState.no,
                    recapState.inRow,
                  )}
                >
                  {d.status === 'accepted' ? 'Accepted' : d.status === 'stale' ? 'Expired' : 'Declined'}
                </span>
              }
            />
          ))}
          <Notes notes={entry.notes} />
        </>
      )}

      {kind === 'create' && b && (
        <>
          <WeekStrip days={weekDays} ws={weekStartOf(S)} />
          {b.routines.length > 1 && (
            <div {...sx(null, pcard.tabs)} style={{ paddingInline: 0 }}>
              {b.routines.map((x, i) => (
                <button
                  key={x.id || i}
                  {...sx(['pcard-tab', i === tab && 'on'], pcard.tab, i === tab && pcard.tabOn)}
                  onClick={() => setTab(i)}
                >
                  <Icon name={glyphOf(x.emoji)} />
                  {x.name}
                </button>
              ))}
            </div>
          )}
          {r && <RoutineBlock r={r} unit={S.unit} speedUnit={speedUnitOf(S)} />}
          <p {...sx(null, pcard.sum)} style={{ fontSize: 'var(--fs-footnote)' }}>
            {entry.rotation
              ? 'Your rotation was set to this plan.'
              : entry.scheduled
                ? 'Your week was set to this schedule.'
                : 'Imported without changing your week.'}
          </p>
        </>
      )}
      {kind === 'create' && !b && (
        <p {...sx(null, pcard.sum)}>This plan was imported before the app kept proposals; only its summary is left.</p>
      )}

      {kind === 'adapt' &&
        entry.decisions.map((d) => (
          <div key={d.id} {...sx('pcard-chg', pcard.chg)}>
            <div {...sx(null, pcard.chgBody)}>
              <div {...sx(null, pcard.chgTitle)}>
                {adaptTitle({ ...d, before: typeof d.before === 'number' ? d.before : undefined })}
              </div>
              <div {...sx(null, pcard.chgWhy)}>{d.why}</div>
            </div>
            <span
              {...sx(null, recapState.base, d.status === 'accepted' ? recapState.yes : recapState.no, recapState.inRow)}
            >
              {d.status === 'accepted' ? 'Accepted' : 'Declined'}
            </span>
          </div>
        ))}
      {kind === 'debrief' && <DebriefBody p={entry} S={S} />}
      {kind === 'revert' && <p {...sx(null, pcard.sum)}>Reverted the last Coach changes.</p>}
      <div style={{ height: 10 }} />
    </div>
  )
}

/** Every proposal ever made, newest first. Nothing the Coach said is gone after a decision. */
function HistorySheet({ S, close, openSheet }: { S: ProfileState; close: () => void; openSheet: OpenSheet }) {
  const log = [...(S.coach?.log || [])].reverse()
  const icon: Record<string, [string, string] | undefined> = {
    create: ['clipboard', 'var(--indigo)'],
    review: ['sparkles', 'var(--acc)'],
    debrief: ['checkCircle', 'var(--green)'],
    revert: ['reset', 'var(--blue)'],
    adapt: ['dumbbell', 'var(--orange)'],
  }
  return (
    <div {...stylex.props(cc.menu)}>
      <h3>Everything the Coach proposed</h3>
      {!log.length && (
        <div {...sx(null, cc.empty)}>
          Nothing yet. Every plan, suggestion and debrief will be kept here, whether you said yes or no.
        </div>
      )}
      <div className="sect-b">
        {log.map((logged) => {
          const e = logViewOf(logged)
          const [ic, tint] = icon[e.kind ?? ''] || ['sparkles', 'var(--acc)']
          const n = e.decisions.length
          const acc = e.decisions.filter((d) => d.status === 'accepted').length
          const title =
            e.kind === 'create'
              ? (e.bundle?.name || 'Coach plan') + (e.iteration > 1 ? ` · ${`Revision ${e.iteration}`}` : '')
              : e.kind === 'debrief'
                ? `Debrief: ${e.workout.name || 'Workout'}` + (e.score != null ? ` · ${e.score}/10` : '')
                : e.kind === 'revert'
                  ? 'Reverted the last Coach changes.'
                  : n === 1
                    ? `${n} suggestion`
                    : `${n} suggestions`
          const sub =
            fmtDate(isoOf(new Date(e.at ?? 0))) +
            ' · ' +
            (e.kind === 'debrief'
              ? String(e.summary || '').slice(0, 60)
              : e.dismissed
                ? 'Declined'
                : e.kind === 'create'
                  ? 'Imported'
                  : e.kind === 'revert'
                    ? ''
                    : `${acc} accepted · ${n - acc} declined`)
          return (
            <Row
              key={e.id}
              icon={ic}
              iconTint={tint}
              title={title}
              subtitle={sub}
              accessory="chevron"
              onClick={() => {
                close()
                openSheet(() => <ProposalDetail entry={logged} S={S} />)
              }}
            />
          )
        })}
      </div>
      <div style={{ height: 10 }} />
    </div>
  )
}

/* ---------------------------------- the others here ---------------------------------- */

/**
 * How you sit against everyone else on this instance — medians only, at least three people
 * sharing, nothing that identifies anyone. The admin turns it on for the instance; each person
 * turns it on for themselves; a person who does not share sees nothing either.
 */
function CohortSheet({ S, toast }: { S: ProfileState; toast: Toast }) {
  const [d, setD] = useState<CohortView | null>(null)
  const [busy, setBusy] = useState(false)
  const load = () =>
    cohortStats()
      .then(setD)
      .catch((e: unknown) => {
        toast(requestErrorText(e, {}, 'Could not load'))
        setD({ ok: false })
      })
  useEffect(() => {
    void load()
  }, [])
  const share = async (v: boolean) => {
    setBusy(true)
    try {
      // The server keeps who shares (POST /api/coach/cohort/share); `load` reads it back. This
      // used to write the boolean into S.coach.share as well, which is the map of what the Coach
      // may read (CoachSees.tsx), so a tap here reset those choices.
      await setCohortShare(v)
      await load()
    } catch (e) {
      toast(requestErrorText(e, {}, 'Could not save'))
    }
    setBusy(false)
  }
  const sharing = !!d?.sharing
  return (
    <div {...stylex.props(cc.menu)}>
      <h3>Compare with others here</h3>
      <Section footer="Only medians across everyone who shares, never a name, a body weight or a single session. Turning this off removes you from the numbers immediately.">
        <Row
          icon="person"
          iconTint="var(--teal)"
          title="Include me"
          subtitle={sharing ? 'Your lifts count towards the medians' : 'Off. You see nothing and share nothing'}
        >
          <Switch checked={sharing} disabled={busy || !d} onChange={share} />
        </Row>
      </Section>
      {!d && <div {...sx(null, cc.empty)}>Loading…</div>}
      {d && sharing && !d.ok && (
        <div {...sx(null, cc.empty)}>
          {d.people != null
            ? `Not enough people are sharing yet (${d.people} of ${d.minPeople} needed). Rope in your gym mates!`
            : 'Not available right now.'}
        </div>
      )}
      {d && sharing && d.ok && (
        <div {...sx(null, cc.ins, cc.insFlush)}>
          <div {...sx(null, cc.tiles)}>
            <Tile v={d.people} l="People" />
            <Tile v={fmtNum(d.sessionsPerWeek?.you ?? 0)} l="Your sessions / wk" />
            <Tile v={fmtNum(d.sessionsPerWeek?.median ?? 0)} l="Median / wk" />
            <Tile v={d.rankPct != null ? d.rankPct + '%' : '–'} l="Your strength rank" />
          </div>
          {!!d.exercises?.length && (
            <div {...sx(null, cc.block)}>
              <div {...sx(null, cc.blockHead)}>
                <span {...sx(null, cc.blockHeadFirst)}>Estimated 1RM, you vs. median</span>
                <span {...sx('dim', cc.blockHeadLast, cc.headDim)}>{S.unit}</span>
              </div>
              {d.exercises.map((x) => {
                const median = x.median ?? 0
                const max = Math.max(median, x.you || 0) || 1
                return (
                  <div key={x.id} {...sx(null, cc.cmp)}>
                    <div {...sx(null, cc.cmpHead)}>
                      <span>{x.name}</span>
                      <span {...sx('dim', cc.cmpHeadDim)}>{x.people} people</span>
                    </div>
                    <div {...sx(null, cc.cmpBar)}>
                      <i
                        {...sx(null, cc.cmpFill, cc.cmpFillYou)}
                        style={{ width: Math.round(((x.you || 0) / max) * 100) + '%' }}
                      />
                      <span {...sx(null, cc.cmpLabel)}>You · {x.you != null ? fmtNum(x.you) : '–'}</span>
                    </div>
                    <div {...sx(null, cc.cmpBar)}>
                      <i {...sx(null, cc.cmpFill)} style={{ width: Math.round((median / max) * 100) + '%' }} />
                      <span {...sx(null, cc.cmpLabel)}>Median · {fmtNum(median)}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {!d.exercises?.length && (
            <div {...sx(null, cc.empty)}>No exercise is trained by three or more people yet.</div>
          )}
        </div>
      )}
      <div style={{ height: 10 }} />
    </div>
  )
}

/* ---------------------------------- cadence ---------------------------------- */

const cadenceLabel = (coach: CoachNamespace) => {
  const c = coach.cadence && coach.cadence !== 'off' ? coach.cadence : null
  if (!c) return 'Off'
  if (c.weekly) return 'Weekly'
  return 'After every few workouts'
}

// The weekly part of a cadence, when it has one.
const weeklyOf = (c: CoachNamespace['cadence']) => (c && c !== 'off' ? c.weekly : undefined)

function cadenceSheet(openSheet: OpenSheet, update: Update) {
  openSheet(() => <CadenceSheet update={update} />)
}
function CadenceSheet({ update }: { update: Update }) {
  const coach = useStore((s) => s.S.coach) || emptyCoach()
  const cadence = coach.cadence && coach.cadence !== 'off' ? coach.cadence : null
  const mode = !cadence ? 'off' : cadence.weekly ? 'weekly' : 'every'
  const weekly = cadence?.weekly
  // A phone with its own key runs them itself, and only while the app is open (lib/coach-schedule.js).

  const onPhone = false
  // Automatic reviews send your training while nobody is looking, so switching them on is where
  // the data-sharing question is asked for them. "Not now" leaves them off.
  const setMode = async (m: string) => {
    if (m !== 'off') {
      try {
        await ensureAiConsent()
      } catch (e) {
        if (!isDeclined(e)) useUI.getState().toast(requestErrorText(e, {}, 'Could not ask the Coach'))
        return
      }
    }
    update((s) => {
      const c = (s.coach = s.coach || emptyCoach())
      c.cadence = m === 'off' ? 'off' : m === 'weekly' ? { weekly: { day: 0, time: '18:00' } } : { everyWorkouts: 4 }
    })
  }
  const patch = (fn: (c: CoachNamespace) => void) =>
    update((s) => {
      const c = (s.coach = s.coach || emptyCoach())
      fn(c)
    })
  return (
    <>
      <h3>Automatic reviews</h3>
      <Section
        footer={
          mode === 'off'
            ? 'Off. The Coach only looks when you ask.'
            : 'You are only notified when the Coach actually has something to suggest.' +
              (onPhone
                ? ' ' +
                  'On this phone the Coach can only look while the app is open: right after a workout, or the next time you open it.'
                : '')
        }
      >
        <SelectRow
          icon="clock"
          iconTint="var(--purple)"
          title="When"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'off', label: 'Off' },
            { value: 'weekly', label: 'Weekly', subtitle: 'On a day and time you choose' },
            { value: 'every', label: 'After every few workouts', subtitle: 'As soon as you have logged enough' },
          ]}
        />
        {mode === 'weekly' && (
          <>
            <SelectRow
              icon="calendar"
              iconTint="var(--orange)"
              title="Day"
              value={weekly?.day ?? 0}
              onChange={(v) =>
                patch((c) => {
                  c.cadence = { weekly: { ...weeklyOf(c.cadence), day: v } }
                })
              }
              options={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, i) => ({
                value: i,
                label: d,
              }))}
            />
            <Row icon="clock" iconTint="var(--purple)" title="Time">
              <input
                type="time"
                className="timef"
                value={weekly?.time || '18:00'}
                onChange={(e) =>
                  patch((c) => {
                    c.cadence = { weekly: { ...weeklyOf(c.cadence), time: e.target.value } }
                  })
                }
              />
            </Row>
          </>
        )}
        {mode === 'every' && (
          <SelectRow
            icon="dumbbell"
            iconTint="var(--teal)"
            title="After how many workouts"
            value={cadence?.everyWorkouts || 4}
            onChange={(v) =>
              patch((c) => {
                c.cadence = { everyWorkouts: v }
              })
            }
            options={[3, 4, 5, 6, 8, 10].map((n) => ({ value: n, label: n === 1 ? `${n} workout` : `${n} workouts` }))}
          />
        )}
      </Section>
    </>
  )
}
