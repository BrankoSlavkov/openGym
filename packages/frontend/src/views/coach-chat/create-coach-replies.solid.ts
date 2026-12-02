// The Coach's replies written into the thread (was use-coach-replies.ts): a job that ended, and an
// answer to a question.
import { createEffect, createMemo } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { appendChat, recordTiming } from '../../lib/coach.ts'
import { awaitedJob, settleAwaited } from '../../lib/coach-awaited.ts'
import { jobErrorText } from '../../lib/coach-errors.ts'
import { resolvePending, type CoachLiveStatus } from '../../components/coach/coach-requests.ts'
import type { CoachState, CoachStatusView } from '../../components/coach/create-coach-status.solid.ts'
import { strOf } from './proposal-data.ts'

type Job = NonNullable<CoachLiveStatus['job']>
type Pending = NonNullable<CoachLiveStatus['pending']>

/** Writes the line for a run that ended: `was` when it was seen running. */
function writeEnded(was: Job | null, { pending, last, lastError }: CoachState) {
  const ms = was?.startedAt ? Date.now() - was.startedAt : 0
  useStore.getState().update((s) => {
    // A run that ended unseen has no duration worth learning from.
    if (was) recordTiming(s, ms)
    // A proposal already applied or discarded was settled on another device (#779): its reply is
    // in that device's thread, which syncs here. "Nothing I would change" would be wrong.
    const settled = last?.outcome === 'applied' || last?.outcome === 'dismissed' || last?.outcome === 'ready'
    if (pending || settled) return
    const errorObj = typeof lastError === 'object' ? lastError : null
    const cls = errorObj?.errorClass || (last?.outcome === 'failed' ? last.errorClass || 'internal' : null)
    appendChat(
      s,
      cls
        ? // The server's own line for the class rides along on `last` (api/coach/jobs.ts): a
          // failure it sorts by cause says which cause, even in a build that has no line of its
          // own for that class yet.
          { role: 'coach', kind: 'error', text: jobErrorText(cls, errorObj?.detail, last?.message) }
        : {
            role: 'coach',
            kind: 'nochange',
            text: last?.reading
              ? last.reading
              : 'I looked through everything and there is nothing I would change right now. Keep it up, and ask me again after a few more sessions.',
          },
    )
  })
}

/** Writes the answer to a question, once: `pid` names the job it answers. */
function writeAnswer(pending: Pending) {
  useStore.getState().update((s) => {
    if ((s.coach?.chat || []).some((m) => m.pid === pending.id)) return
    // What it offered to do and the pages it read ride on the line (components/coach-actions/).
    appendChat(s, {
      role: 'coach',
      kind: 'text',
      text: strOf(pending.answer) ?? '',
      pid: typeof pending.id === 'string' ? pending.id : undefined,
      ...(Array.isArray(pending.actions) && pending.actions.length ? { actions: pending.actions.slice(0, 6) } : {}),
      ...(Array.isArray(pending.sources) && pending.sources.length ? { sources: pending.sources.slice(0, 8) } : {}),
    })
  })
}

export function createCoachReplies({ state, pending, job, refresh, isCurrent }: CoachStatusView) {
  let seen: Job | null = null

  // A job that ends is either a proposal, "nothing to change", or a failure. The server tells
  // the client none of that directly (the job simply stops appearing), so the transition is
  // read here, once, and written into the thread as the Coach's reply. Two ways to see it end:
  // the job was seen running and is now gone, or the run this app started (its id came back
  // from the start request) is already the server's last outcome: a provider that refuses the
  // connection fails the run before the first status poll, and it is never seen running at all.
  // `state()` is the same object until something in it changes (create-coach-status).
  createEffect(state, (s) => {
    if (s.loading || !isCurrent()) {
      // Nothing read yet, or another account's status now: a job of the last one ends in no thread.
      seen = null
      return
    }
    const was = seen
    seen = s.job ?? null
    if (s.job) return
    const mine = awaitedJob()
    const endedUnseen = !was && !!mine && s.last?.id === mine
    if (!was && !endedUnseen) return
    settleAwaited(was ? was.id : mine)
    writeEnded(was, s)
  })

  // An answer to a question (an `ask` job) has nothing to decide: it goes into the thread as the
  // Coach's reply, once, so a second poll that still shows it pending cannot write it twice, and
  // the server is told it was read.
  const answer = createMemo(
    () => {
      const p = pending()
      return p?.kind === 'ask' && !job() ? p : null
    },
    { equals: (a, b) => a?.id === b?.id },
  )
  createEffect(answer, (p) => {
    if (!p || !isCurrent()) return
    writeAnswer(p)
    resolvePending({ accepted: ['ask'] })
      .catch(() => {})
      .finally(() => void refresh())
  })
}
