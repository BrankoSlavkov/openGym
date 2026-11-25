import { useEffect, useRef } from 'react'
import { appendChat, recordTiming } from '../../lib/coach.ts'
import { jobErrorText, awaitedJob, settleAwaited, resolvePending } from '../../lib/coach-api.ts'
import { strOf } from './proposal-data.ts'
import type { CoachLiveStatus, useCoachStatus } from '../../lib/coach-api.ts'
import type { Update } from './types.ts'

/** The status poll's answer, and the ways to write the reply and ask again. */
type RepliesInput = Pick<
  ReturnType<typeof useCoachStatus>,
  'job' | 'pending' | 'loading' | 'lastError' | 'last' | 'refresh'
> & {
  update: Update
}

// The Coach's replies written into the thread (moved out of views/CoachChat.tsx): a job that ended,
// and an answer to a question.
export function useCoachReplies({ job, pending, loading, lastError, last, refresh, update }: RepliesInput) {
  const prevJob = useRef<CoachLiveStatus['job']>(null)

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
}
