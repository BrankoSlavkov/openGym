/** @jsxImportSource @solidjs/web */
import * as api from '../generated/fetch.ts'
import { allowAi, consentTarget, hasAiConsent, type ConsentTarget } from '../lib/coach-consent.ts'
import { dataAction, dataQuery, sessionSignal } from './session.solid.ts'

export const getCoachStatus = dataQuery('/api/coach/status', (signal) => api.getCoachStatus({ signal }))
export const getCoachCohort = dataQuery('/api/coach/cohort', (signal) => api.getCoachCohort({ signal }))
export const getCoachDisclosure = dataQuery('/api/coach/disclosure', (signal) => api.getCoachDisclosure({ signal }))

type ConfirmConsent = (target: ConsentTarget) => Promise<boolean>

function coachJob<Body, Result>(request: (body: Body) => Promise<Result>) {
  return dataAction(async (body: Body, confirmConsent: ConfirmConsent) => {
    const signal = sessionSignal()
    // Provider settings can change between jobs. Ask for fresh disclosure before sending training data.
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
    return request(body)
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
