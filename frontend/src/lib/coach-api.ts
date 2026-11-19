// Talking to the Coach endpoints, and knowing when to stop.
//
// Jobs are minutes-scale, so the client polls. The one rule worth stating: polling only runs
// while a Coach surface is on screen or a job is known to be in flight. An app that pings the
// server every thirty seconds forever because a feature exists is an app that costs battery
// for a feature nobody is using.

import { useEffect, useState, useCallback, useRef } from 'react'
import {
  getCoachStatus,
  getCoachCohort,
  getCoachDisclosure,
  postCoachReview,
  postCoachPlan,
  postCoachDebrief,
  postCoachAsk,
  postCoachAdapt,
  postCoachCohortShare,
  postCoachResolve,
  postCoachForget,
} from '../generated/api.ts'
import type {
  CoachStatus,
  CoachProposal,
  CoachIntake,
  PostCoachAdaptBody,
  PostCoachResolveBody,
} from '../generated/models/index.ts'
import type { AppState } from './domain-types.ts'
import type { PendingProposal } from '../../../packages/shared/src/coach/pending.ts'
import type { ApiError } from './api.ts'

export type CoachLiveStatus = Omit<CoachStatus, 'pending' | 'cap' | 'job'> & {
  // The demo's proposals include `ask` and `adapt` answers, which CoachProposal does not describe.
  pending?: CoachProposal | PendingProposal | null
  cap?: CoachStatus['cap'] | null
  // The demo also runs `ask` and `adapt` jobs, which the generated kind list does not name.
  job?: (Omit<NonNullable<CoachStatus['job']>, 'kind'> & { kind?: string }) | null
  // The demo reports a job that ended without a proposal as { errorClass, detail }.
  lastError?: string | { errorClass: string; detail: string } | null
}

import { DEMO } from './demo.ts'

import { useStore } from '../store/useStore.ts'
import { todayForCoach } from './coach-context.ts'

const POLL_MS = 3000 // a job is running: often enough to feel live
const IDLE_MS = 60000 // a Coach screen is open but nothing is running

// The demo build has no backend, so it answers these locally with a canned proposal built
// from its own seeded profile (lib/coach-demo.js). Everything downstream — validation,
// staleness, apply, revert, the log — runs unchanged; only the provider is faked. The module
// is imported dynamically so none of it lands in a self-hosted bundle.
let demoMod: typeof import('./coach-demo.ts') | null = null
const demo = async () => (demoMod = demoMod || (await import('./coach-demo.ts')))
const S = () => useStore.getState().S

// The job this app last started and has not written a reply for yet. A run that fails before
// the first status poll — a provider refusing the connection answers in milliseconds — is never
// seen running, so "running, then gone" cannot be the only way the chat learns a run ended: it
// also compares the server's last outcome with the id the start request returned. Kept here,
// at module level, because the plan the intake asks for is started on another screen.
let awaited: string | null = null
const track = <T extends { job?: { id?: string } | null }>(r: T): T => {
  if (r?.job?.id) awaited = r.job.id
  return r
}
export const awaitedJob = () => awaited
export const settleAwaited = (id?: string | null) => {
  if (!id || awaited === id) awaited = null
}

/* The one question before anything leaves for an AI provider (Apple 5.1.2(i), and plain manners).
   Asked here, at the single door every job goes through, so no screen can start one around it:
   the provider and host come from the same disclosure the intake shows, and a yes is kept per
   provider and host on this device (lib/coach-consent.js). The demo answers locally and a model
   on your own network is not a third party, so neither asks. "Not now" rejects with code
   'declined' and `quiet`, which the screens let pass without a toast: you said no, you know. */
export const coachVia = () => (DEMO ? 'demo' : 'server')
export const isDeclined = (e: unknown) => !!e && typeof e === 'object' && 'code' in e && e.code === 'declined'
export async function ensureAiConsent() {
  if (DEMO) return true
  const { consentTarget, hasAiConsent, allowAi } = await import('./coach-consent.ts')
  const target = consentTarget(await disclosure(), coachVia())
  if (!target || target.local || (await hasAiConsent(target))) return true
  const { askAiConsent } = await import('../components/CoachConsentSheet.tsx')
  if (await askAiConsent(target)) {
    await allowAi(target)
    return true
  }
  throw Object.assign(new Error('Okay, nothing was sent.'), {
    code: 'declined',
    quiet: true,
    data: { code: 'declined' },
  })
}
const asked =
  <Args extends unknown[], Result>(fn: (...args: Args) => Promise<Result>) =>
  async (...a: Args): Promise<Result> => {
    await ensureAiConsent()
    return fn(...a)
  }

const coachStatus = async (): Promise<CoachLiveStatus> => (DEMO ? (await demo()).demoStatus() : getCoachStatus())
const _requestReview = async (note?: string) =>
  DEMO ? (await demo()).demoReview(S()) : postCoachReview({ note: note || '' })
export const requestReview = (...a: Parameters<typeof _requestReview>) => asked(_requestReview)(...a).then(track)
const _requestPlan = async (intake: CoachIntake) =>
  DEMO ? (await demo()).demoPlan(S(), intake) : postCoachPlan({ intake })
export const requestPlan = (...a: Parameters<typeof _requestPlan>) => asked(_requestPlan)(...a).then(track)
const _refinePlan = async (text: string) => (DEMO ? (await demo()).demoRefine(S()) : postCoachPlan({ refine: text }))
export const refinePlan = (...a: Parameters<typeof _refinePlan>) => asked(_refinePlan)(...a).then(track)
const _requestDebrief = async (workoutId?: string | null) =>
  DEMO ? (await demo()).demoDebrief(S(), workoutId) : postCoachDebrief({ workoutId: workoutId || null })
export const requestDebrief = (...a: Parameters<typeof _requestDebrief>) => asked(_requestDebrief)(...a).then(track)
// A question in the chat, answered in words (the `ask` job). The session running here goes along
// (lib/coach-context.js): the server never holds it.
// Routines from the library that match the question (lib/routine-library.js), so the Coach can
// offer one to import. Lazy: the library carries the exercise catalogue.
async function routinesForCoach(st: AppState, text: string) {
  try {
    return await (await import('./routine-library.ts')).routineHits(st, text)
  } catch {
    return []
  }
}
const _askCoach = async (text: string) => {
  if (DEMO) return (await demo()).demoAsk(S(), text)
  const st = S()
  const routines = await routinesForCoach(st, text)
  return postCoachAsk({ text, today: todayForCoach(st) || undefined, routines })
}
export const askCoach = (...a: Parameters<typeof _askCoach>) => asked(_askCoach)(...a).then(track)
// "Ask the Coach" on an exercise mid-workout (the `adapt` job): `entry` is its index in the running
// session, `reason` one of pain/busy/short/great/tired/other, `text` optional. The session goes
// along (lib/coach-context.js) with its id, so the answer can be matched to this workout.
const _requestAdapt = async ({ entry, reason, text }: Pick<PostCoachAdaptBody, 'entry' | 'reason' | 'text'>) => {
  const st = S()
  const today = todayForCoach(st)
  if (!today) throw Object.assign(new Error('There’s no workout running.'), { code: 'invalid' })
  const body = {
    today,
    entry,
    reason: reason || 'other',
    text: String(text || '').trim(),
    activeId: st.active?.id || null,
  }
  return DEMO ? (await demo()).demoAdapt(st, body) : postCoachAdapt({ ...body, activeId: body.activeId ?? undefined })
}
export const requestAdapt = (...a: Parameters<typeof _requestAdapt>) => asked(_requestAdapt)(...a).then(track)
// The room: anonymous medians across the profiles on this instance that opted in. Only a
// server has a room; the demo answers locally.
export const cohortStats = async () => (DEMO ? (await demo()).demoCohort(S()) : getCoachCohort())
export const setCohortShare = async (share: boolean) =>
  DEMO ? { ok: true, sharing: !!share } : postCoachCohortShare({ share: !!share })
export const resolvePending = async (body?: PostCoachResolveBody) =>
  DEMO ? (await demo()).demoResolve() : postCoachResolve(body)
export const forgetCoach = async () => (DEMO ? (await demo()).demoResolve() : postCoachForget())
export const disclosure = async () => (DEMO ? (await demo()).demoDisclosure() : getCoachDisclosure())

/**
 * Live job/proposal state.
 *
 * `active` lets a caller (the Home card) subscribe only while it is mounted and visible;
 * everything else keeps the poll off. Errors are swallowed on purpose — a Coach status call
 * failing while you are mid-workout is not something to interrupt anyone about.
 *
 * It is also how a screen keeps from asking a server that has no Coach: the chat passes what
 * lib/use-coach-gate.js knows. Opened straight on #/coach (a reload, a bookmark) on such a
 * server, it used to ask once before it left for Home, and the browser logged the 503 (401 for a
 * guest) as an error. The server's answers are what they were; the app just knows not to ask.
 */
export function useCoachStatus(active = true) {
  const [state, setState] = useState<CoachLiveStatus & { loading: boolean }>({
    job: null,
    pending: null,
    cap: null,
    loading: true,
  })
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const loop = useRef<(() => Promise<void>) | null>(null) // the running poll loop's `tick`, so a manual refresh can re-pace it
  const seq = useRef(0) // which status request is the newest one

  const refresh = useCallback(async (): Promise<CoachLiveStatus | null> => {
    const mine = ++seq.current
    try {
      const s = await coachStatus()
      // An answer that arrives after a newer request was sent is older than what that request
      // will bring: the idle poll in flight when a run is started must not land after the
      // refresh that follows the start, putting back the run count and last outcome from before.
      if (mine !== seq.current) return s
      setState({ ...s, loading: false })
      // A refresh that finds a job in flight — the one the caller just started — must not leave
      // the loop asleep on its idle cadence: without this the card shows up to a minute after
      // the job ended, sitting on "thinking…" the whole time.
      if (s?.job && loop.current) {
        clearTimeout(timer.current)
        timer.current = setTimeout(loop.current, POLL_MS)
      }
      return s
    } catch (e) {
      if (mine === seq.current) setState((s) => ({ ...s, loading: false }))
      // The server says its Coach is off (503, code off) while this app still holds a config
      // that says it is on: an admin switched it off since. Asking the config again turns the
      // Coach screens off (lib/use-coach-gate.js) and with them this poll, which would otherwise
      // collect the same refusal once a minute.
      const error = e as ApiError | null
      if (error?.status === 503 && error?.data?.code === 'off' && useStore.getState().config?.coach?.enabled) {
        Promise.resolve(useStore.getState().refreshConfig?.()).catch(() => {})
      }
      return null
    }
  }, [])

  useEffect(() => {
    if (!active) return
    let stopped = false
    const tick = async () => {
      const s = await refresh()
      if (stopped) return
      clearTimeout(timer.current)
      timer.current = setTimeout(tick, s?.job ? POLL_MS : IDLE_MS)
    }
    loop.current = tick
    void tick()
    return () => {
      stopped = true
      loop.current = null
      clearTimeout(timer.current)
    }
  }, [active, refresh])

  return { ...state, refresh }
}

// Server failure classes, in the app's voice. The provider's own words go to the admin card;
// what a lifter needs is what it means for them and whether trying again will help.
// The lookup is (JOB_ERRORS as Record<string, string>)[cls || ''].
export const JOB_ERRORS = {
  get off() {
    return 'The Coach isn’t set up on this instance.'
  },
  get busy() {
    return 'The Coach is already thinking about your training.'
  },
  get cap() {
    return 'The Coach is taking a rest day. Try again tomorrow.'
  },
  get consent() {
    return 'The Coach needs your go-ahead first.'
  },
  get timeout() {
    return 'The Coach took too long and gave up.'
  },
  get auth() {
    return 'The Coach couldn’t sign in to its provider. The instance owner needs to check its setup.'
  },
  get missing() {
    return 'The Coach isn’t installed properly on this instance.'
  },
  get provider() {
    return 'The Coach couldn’t run. The instance owner needs to check its setup.'
  },
  // The causes api/coach/core/failure.js sorts a provider failure into, each with its own fix.
  get quota() {
    return 'The Coach hit its AI provider’s limit. Try again later, or the instance owner needs to check the plan or key.'
  },
  get schema() {
    return 'The Coach’s AI provider rejected the request format. The instance owner needs to try another model.'
  },
  get outage() {
    return 'The Coach’s AI provider is having an outage. Try again in a little while.'
  },
  get unreachable() {
    return 'The Coach couldn’t reach its AI provider. The instance owner needs to check the endpoint and the network.'
  },
  get cutoff() {
    return 'The connection to the AI provider dropped while the Coach was thinking. Try again, ideally on Wi-Fi.'
  },
  get unusable() {
    return 'The Coach answered with something the app couldn’t use.'
  },
  get restart() {
    return 'The server restarted while the Coach was thinking.'
  },
  get nostate() {
    return 'The Coach couldn’t read your training data.'
  },
  get noworkout() {
    return 'There’s no workout to look at yet. Log one first.'
  },
  // The refusal at enqueue when the process cannot drop privileges (api/coach/jobs.js). The same
  // words as api/coach/routes.js USER_ERROR.unprivileged; what to fix goes to the admin card.
  get unprivileged() {
    return 'The Coach is switched off on this instance for safety reasons.'
  },
  get internal() {
    return 'Something went wrong on the server.'
  },
}

// The same failures on a phone that brought its own key: there is no instance owner to
// check anything, the person reading this is the operator, and the provider's own words
// are the only thing that lets them fix it (a spent quota, a wrong model, a rejected key).
export const BYOK_ERRORS = {
  get auth() {
    return 'Your AI provider rejected the key on this phone. Check it under Settings → AI Coach.'
  },
  get missing() {
    return 'The Coach isn’t set up on this phone. Check Settings → AI Coach.'
  },
  get provider() {
    return 'Your AI provider couldn’t answer.'
  },
  get cutoff() {
    return 'The connection to your AI provider dropped while the Coach was thinking. Try again, ideally on Wi-Fi.'
  },
  get unusable() {
    return 'The Coach answered with something the app couldn’t use.'
  },
  get internal() {
    return 'Something went wrong on this phone.'
  },
}

// The classes that mean the provider call itself failed, as opposed to the app or the server.
// A phone with its own key has one line for all of them ("Your AI provider couldn't answer.")
// and the provider's own words attached under it, which is the part its operator can act on.
const PROVIDER_CLASSES = new Set([
  'auth',
  'quota',
  'schema',
  'outage',
  'cutoff',
  'unreachable',
  'timeout',
  'missing',
  'provider',
])

/** The line the person sees for a failed job — with the reason attached where they can act on it.
 *
 *  `serverText` is the API's own short line for a failure class this build has no translated line
 *  for. The server sorts a provider failure by cause now (quota, schema, outage, unreachable), and
 *  a class the app has never heard of used to fall back on "Something went wrong on the server.",
 *  which is both untrue and useless. The app's own line still wins wherever there is one, so a
 *  translated build keeps translating; the server's English is only the last resort.
 */
export function jobErrorText(cls?: string, detail?: unknown, serverText?: string | null) {
  const own = false
  // On a phone with its own key the instance-owner lines for the provider causes would point at
  // somebody who isn't there: the provider line plus the provider's own words says it better.
  const base = own
    ? (BYOK_ERRORS as Record<string, string>)[cls || ''] ||
      (PROVIDER_CLASSES.has(cls || '') && !['timeout', 'missing'].includes(cls || '')
        ? BYOK_ERRORS.provider
        : (JOB_ERRORS as Record<string, string>)[cls || '']) ||
      BYOK_ERRORS.internal
    : (JOB_ERRORS as Record<string, string>)[cls || ''] || serverText || JOB_ERRORS.internal
  const why =
    own && detail
      ? String(detail as string)
          .trim()
          .slice(0, 300)
      : ''
  return why ? `${base}\n${why}` : base
}
