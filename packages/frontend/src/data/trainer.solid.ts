/** @jsxImportSource @solidjs/web */
import * as api from '../generated/fetch.ts'
import { dataAction, dataKey, dataQuery } from './session.solid.ts'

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
