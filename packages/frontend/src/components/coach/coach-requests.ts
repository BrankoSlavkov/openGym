// What the Coach chat and the mid-workout sheet ask the server (migration-plan.md, D6; was
// lib/coach-api.ts): the status, every kind of job, resolving a proposal and the comparison with
// others, through src/data/. Every job goes through the data layer's one door, which asks the
// data-sharing question first (data/coach.solid.ts ensureCoachConsent); what a job carries of the
// running workout is read after that answer, not before. The started job is noted for the chat
// (lib/coach-awaited.ts).
//
// The demo build has no backend, so it answers these locally with a canned proposal built from its
// own seeded profile (lib/coach-demo.ts). Everything downstream (validation, staleness, apply,
// revert, the log) runs unchanged; only the provider is faked. The module is imported dynamically,
// so none of it lands in a self-hosted bundle.
import { runWithOwner } from 'solid-js'
import { revalidate } from '@solidjs/router'
import type {
  CoachCohort,
  CoachProposal,
  CoachStatus,
  PostCoachAdaptBody,
  PostCoachResolveBody,
} from '../../generated/models/index.ts'
import type { PendingProposal } from '../../../../shared/src/coach/pending.ts'
import { useStore } from '../../store/useStore.ts'
import { DEMO } from '../../lib/demo.ts'
import { todayForCoach } from '../../lib/coach-context.ts'
import { trackJob } from '../../lib/coach-awaited.ts'
import type { DemoCohort } from '../../lib/coach-demo.ts'
import type { AppState } from '../../lib/domain-types.ts'
import {
  askCoach as postAsk,
  ensureCoachConsent,
  getCoachCohort,
  getCoachStatus,
  requestCoachAdapt,
  requestCoachDebrief,
  requestCoachPlan,
  requestCoachReview,
  resolveCoachPending,
  setCoachCohortShare,
} from '../../data/index.solid.ts'
import { askAiConsent } from '../CoachConsentSheet.solid.tsx'

export { sendPlan as requestPlan } from '../../views/coach-intake/plan-request.ts'

export type CoachLiveStatus = Omit<CoachStatus, 'pending' | 'cap' | 'job'> & {
  // The demo's proposals include `ask` and `adapt` answers, which CoachProposal does not describe.
  pending?: CoachProposal | PendingProposal | null
  cap?: CoachStatus['cap'] | null
  // The demo also runs `ask` and `adapt` jobs, which the generated kind list does not name.
  job?: (Omit<NonNullable<CoachStatus['job']>, 'kind'> & { kind?: string }) | null
  // The demo reports a job that ended without a proposal as { errorClass, detail }.
  lastError?: string | { errorClass: string; detail: string } | null
}

const demo = () => import('../../lib/coach-demo.ts')
const S = () => useStore.getState().S

// Asked fresh, outside any owner: the query neither tracks nor needs the router.
const fresh = <T>(read: (() => Promise<T>) & { key: string }): Promise<T> =>
  runWithOwner(null, () => {
    revalidate(read.key)
    return read()
  })

export const readCoachStatus = async (): Promise<CoachLiveStatus> =>
  DEMO ? (await demo()).demoStatus() : fresh(getCoachStatus)

/** Asks the data-sharing question on its own: automatic reviews send with nobody there to ask. */
export async function ensureAiConsent(): Promise<void> {
  if (!DEMO) await ensureCoachConsent(askAiConsent)
}

export const requestReview = async (note = '') =>
  trackJob(DEMO ? (await demo()).demoReview(S()) : await requestCoachReview({ note }, askAiConsent))

export const refinePlan = async (text: string) =>
  trackJob(DEMO ? (await demo()).demoRefine(S()) : await requestCoachPlan({ refine: text }, askAiConsent))

export const requestDebrief = async (workoutId: string | null = null) =>
  trackJob(DEMO ? (await demo()).demoDebrief(S(), workoutId) : await requestCoachDebrief({ workoutId }, askAiConsent))

// Routines from the library that match the question (lib/routine-library.ts), so the Coach can
// offer one to import. Lazy: the library carries the exercise catalogue.
async function routinesForCoach(st: AppState, text: string) {
  try {
    return await (await import('../../lib/routine-library.ts')).routineHits(st, text)
  } catch {
    return []
  }
}

/** A question in the chat, answered in words (the `ask` job). The session running here goes along
 *  (lib/coach-context.ts): the server never holds it. */
export const askCoach = async (text: string) => {
  if (DEMO) return trackJob((await demo()).demoAsk(S(), text))
  const body = async () => {
    const st = S()
    const routines = await routinesForCoach(st, text)
    return { text, today: todayForCoach(st) || undefined, routines }
  }
  return trackJob(await postAsk(body, askAiConsent))
}

type AdaptAsk = Pick<PostCoachAdaptBody, 'entry' | 'reason' | 'text'>
function adaptBody({ entry, reason, text }: AdaptAsk) {
  const st = S()
  const today = todayForCoach(st)
  if (!today) throw Object.assign(new Error('There’s no workout running.'), { code: 'invalid' })
  return { today, entry, reason: reason || 'other', text: String(text || '').trim(), activeId: st.active?.id || null }
}

/** "Ask the Coach" on an exercise mid-workout (the `adapt` job): `entry` is its index in the running
 *  session. The session goes along with its id, so the answer can be matched to this workout. */
export const requestAdapt = async (ask: AdaptAsk) =>
  trackJob(
    DEMO
      ? (await demo()).demoAdapt(S(), adaptBody(ask))
      : await requestCoachAdapt(() => {
          const body = adaptBody(ask)
          return { ...body, activeId: body.activeId || undefined }
        }, askAiConsent),
  )

export const resolvePending = async (body: PostCoachResolveBody) =>
  DEMO ? (await demo()).demoResolve() : resolveCoachPending(body)

/** The cohort comparison, from the server or the demo. */
export type CohortView = CoachCohort | DemoCohort | { ok: false; sharing?: undefined; people?: undefined }
// The room: anonymous medians across the profiles on this instance that opted in. Only a server has
// a room; the demo answers locally.
export const cohortStats = async (): Promise<CohortView> =>
  DEMO ? (await demo()).demoCohort(S()) : fresh(getCoachCohort)
export const setCohortShare = async (share: boolean) =>
  DEMO ? { ok: true, sharing: share } : setCoachCohortShare({ share })
