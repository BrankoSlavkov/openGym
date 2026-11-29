/** @jsxImportSource @solidjs/web */
import * as api from '../generated/fetch.ts'
import type { SharingConnectBody, SharingUpdateBody } from '../generated/models/index.ts'
import { todayISO } from '../lib/format.ts'
import { dataAction, dataQuery, readFresh } from './session.solid.ts'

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
export const connectTrainer = dataAction(
  ({
    code,
    scopes,
    leadScopes,
    consent,
    lang,
  }: SharingConnectBody & { consent: NonNullable<SharingConnectBody['consent']> }) =>
    api.sharingConnect({ code, scopes, leadScopes, consent: { v: consent.v, hash: consent.hash }, lang }),
  ...sharingKeys,
)
export const declineTrainerCode = dataAction(api.sharingDecline, ...sharingKeys)
export const updateGrant = dataAction(
  ({ id, scopes, consent, lang }: SharingUpdateBody & { consent: NonNullable<SharingUpdateBody['consent']> }) =>
    api.sharingUpdate({ id, scopes, consent: { v: consent.v, hash: consent.hash }, lang }),
  ...sharingKeys,
)
export const disconnectGrant = dataAction(api.sharingDisconnect, ...sharingKeys)
export const leaveGym = dataAction(api.sharingLeave, ...sharingKeys)

export const loadSharing = () => readFresh(getSharing)
export const loadSharingLog = () => readFresh(getSharingLog)
export const loadSharingExport = () => readFresh(getSharingExport)
export const loadSharingInbox = () => readFresh(getSharingInbox)
export const loadGrantPreview = (id: string) => readFresh(previewGrant, id, todayISO())
