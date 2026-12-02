/** @jsxImportSource @solidjs/web */
import * as api from '../generated/fetch.ts'
import { allowAi, consentTarget, hasAiConsent, type ConsentTarget } from '../lib/coach-consent.ts'
import { dataAction, dataQuery, sessionSignal } from './session.solid.ts'

export const getCoachStatus = dataQuery('/api/coach/status', (signal) => api.getCoachStatus({ signal }))
export const getCoachCohort = dataQuery('/api/coach/cohort', (signal) => api.getCoachCohort({ signal }))
export const getCoachDisclosure = dataQuery('/api/coach/disclosure', (signal) => api.getCoachDisclosure({ signal }))

type ConfirmConsent = (target: ConsentTarget) => Promise<boolean>
/** A request's body, or what builds it once the data may leave (what it holds is read then, not before). */
type CoachBody<Body> = Body | (() => Body | Promise<Body>)

const bodyOf = <Body extends object>(body: CoachBody<Body>) =>
  typeof body === 'function' ? (body as () => Body | Promise<Body>)() : body

/**
 * The one question before anything leaves for an AI provider: the provider and host come from a
 * fresh disclosure (provider settings can change between jobs), a yes is kept per provider and host
 * on this device (lib/coach-consent.ts), and a model on the server's own network is not asked about.
 * "Not now" rejects with code 'declined' and `quiet`, which the screens let pass without a toast.
 */
export async function ensureCoachConsent(confirmConsent: ConfirmConsent): Promise<void> {
  const signal = sessionSignal()
  const target = consentTarget(await api.getCoachDisclosure({ signal }), 'server')
  if (signal.aborted) throw signal.reason
  if (target && !target.local && !(await hasAiConsent(target))) {
    if (signal.aborted) throw signal.reason
    if (!(await confirmConsent(target))) {
      throw Object.assign(new Error('Okay, nothing was sent.'), {
        code: 'declined',
        quiet: true,
        data: { code: 'declined' },
      })
    }
    if (signal.aborted) throw signal.reason
    await allowAi(target)
  }
  if (signal.aborted) throw signal.reason
}

function coachJob<Body extends object, Result>(request: (body: Body) => Promise<Result>) {
  return dataAction(async (body: CoachBody<Body>, confirmConsent: ConfirmConsent) => {
    const signal = sessionSignal()
    await ensureCoachConsent(confirmConsent)
    const ready = await bodyOf(body)
    if (signal.aborted) throw signal.reason
    return request(ready)
  }, getCoachStatus.key)
}

export const requestCoachReview = coachJob(api.postCoachReview)
export const requestCoachPlan = coachJob(api.postCoachPlan)
export const requestCoachDebrief = coachJob(api.postCoachDebrief)
export const askCoach = coachJob(api.postCoachAsk)
export const requestCoachAdapt = coachJob(api.postCoachAdapt)
export const setCoachCohortShare = dataAction(api.postCoachCohortShare, getCoachCohort.key, getCoachStatus.key)
export const resolveCoachPending = dataAction(api.postCoachResolve, getCoachStatus.key)
export const forgetCoach = dataAction(api.postCoachForget, getCoachStatus.key, getCoachCohort.key)
