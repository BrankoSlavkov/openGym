/** @jsxImportSource @solidjs/web */
import * as api from '../generated/fetch.ts'
import { apiBlob } from '../lib/api.ts'
import { todayISO } from '../lib/format.ts'
import { dataAction, dataKey, dataQuery, readFresh, sessionSignal } from './session.solid.ts'

export const getTrainerOverview = dataQuery('/api/trainer/overview', (signal) => api.trainerOverview({ signal }))
export const getTrainerMembers = dataQuery('/api/trainer/members', (signal, today: string) =>
  api.trainerMembers({ today }, { signal }),
)
export const getTrainerMember = dataQuery('/api/trainer/member', (signal, id: string, today: string, before?: string) =>
  api.trainerMember({ id, before, today }, { signal }),
)
export const getGymOverview = dataQuery('/api/gym/overview', (signal, id: string, today: string) =>
  api.gymOverview({ id, today }, { signal }),
)

// Trainer changes can affect the dashboard, member projections and the member's sharing screens.
const trainerKeys = ['/api/trainer/', '/api/gym/', '/api/sharing/'].map(dataKey)
export const sendTrainerOps = dataAction(api.trainerOps, ...trainerKeys)
export const assignRoutine = dataAction(api.trainerAssign, ...trainerKeys)
export const commentOnWorkout = dataAction(api.trainerComment, ...trainerKeys)
export const makeTrainerCode = dataAction(api.trainerCode, ...trainerKeys)
export const answerTrainerRequest = dataAction(api.trainerAnswer, ...trainerKeys)
export const dropTrainerMember = dataAction(api.trainerDisconnect, ...trainerKeys)
export const makeGymCode = dataAction(api.gymCode, ...trainerKeys)
export const setGymTrainer = dataAction(api.gymStaff, ...trainerKeys)
export const answerSharingItem = dataAction(api.sharingInboxAnswer, ...trainerKeys)
export const markSharingSeen = dataAction(api.sharingInboxSeen, ...trainerKeys)
export const undoTrainerChange = dataAction(api.sharingUndo, ...trainerKeys)

export const loadTrainerOverview = () => readFresh(getTrainerOverview)
export const loadTrainerMembers = () => readFresh(getTrainerMembers, todayISO())
export const loadTrainerMember = (id: string, before?: string) => readFresh(getTrainerMember, id, todayISO(), before)
export const loadGymOverview = (id: string) => readFresh(getGymOverview, id, todayISO())

/** A photo is requested for each view, with the transport's download cap and grant check. */
export async function loadTrainerPhoto(memberId: string, hash: string, request: AbortController) {
  const account = sessionSignal()
  const abort = () => request.abort(account.reason)
  account.addEventListener('abort', abort, { once: true })
  try {
    return await apiBlob('/api/trainer/member/photo?' + new URLSearchParams({ id: memberId, hash }), {
      expectSize: 25 * 1048576,
      signal: request.signal,
    })
  } finally {
    account.removeEventListener('abort', abort)
  }
}
