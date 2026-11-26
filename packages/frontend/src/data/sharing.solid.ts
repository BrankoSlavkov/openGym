/** @jsxImportSource @solidjs/web */
import * as api from '../generated/fetch.ts'
import { dataAction, dataQuery } from './session.solid.ts'

export const getSharing = dataQuery('/api/sharing/overview', (signal) => api.sharingOverview({ signal }))
export const getSharingLog = dataQuery('/api/sharing/log', (signal, before?: number | null) =>
  api.sharingLog({ limit: 50, ...(before ? { before } : {}) }, { signal }),
)
export const getSharingExport = dataQuery('/api/sharing/export', (signal) => api.sharingExport({ signal }))
export const getSharingInbox = dataQuery('/api/sharing/inbox', (signal) => api.sharingInbox({ signal }))
export const previewGrant = dataQuery('/api/sharing/preview', (signal, id: string, today: string) =>
  api.sharingPreview({ grant: id, today }, { signal }),
)

// Code checks count attempts on the server, so each explicit check makes a new request.
export const checkTrainerCode = dataAction((code: string) => api.sharingCode({ code }))
const sharingKeys = [getSharing.key, getSharingLog.key, getSharingExport.key, getSharingInbox.key, previewGrant.key]
export const connectTrainer = dataAction(api.sharingConnect, ...sharingKeys)
export const declineTrainerCode = dataAction(api.sharingDecline, ...sharingKeys)
export const updateGrant = dataAction(api.sharingUpdate, ...sharingKeys)
export const disconnectGrant = dataAction(api.sharingDisconnect, ...sharingKeys)
export const leaveGym = dataAction(api.sharingLeave, ...sharingKeys)
