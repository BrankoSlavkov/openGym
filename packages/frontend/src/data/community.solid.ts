/** @jsxImportSource @solidjs/web */
import * as api from '../generated/fetch.ts'
import type { AdminListSharedParams, EditSharedBody, ListSharedParams } from '../generated/models/index.ts'
import { apiBlob } from '../lib/api.ts'
import { dataAction, dataQuery } from './session.solid.ts'

export const listShared = dataQuery('/api/shared', (signal, params: ListSharedParams = {}) => {
  const { sort = 'new', q, ...filters } = params
  return api.listShared({ ...filters, sort, q: q?.trim() || undefined }, { signal })
})
export const getShared = dataQuery('/api/shared/item', (signal, id: string) => api.getShared(id, { signal }))
export const listAdminShared = dataQuery('/api/admin/shared', (signal, params?: AdminListSharedParams) =>
  api.adminListShared(params, { signal }),
)

// Keep the same size and idle-time checks as the app's other media downloads.
export const getSharedMedia = dataQuery('/api/shared/media', (signal, hash: string, size?: number) =>
  apiBlob('/api/shared/media/' + hash, { expectSize: size, signal }),
)

const communityKeys = [listShared.key, listAdminShared.key, getShared.key]
export const publishShared = dataAction(api.publishShared, ...communityKeys)
export const editShared = dataAction(
  (id: string, rev: number, body: EditSharedBody) =>
    api.editShared(id, { ...body, rev }, { headers: { 'If-Match': String(rev) } }),
  ...communityKeys,
)
export const withdrawShared = dataAction(api.withdrawShared, ...communityKeys)
export const importShared = dataAction((id: string) => api.importShared(id, {}), ...communityKeys)
export const reportShared = dataAction(api.reportShared, ...communityKeys)
export const moderateShared = dataAction(api.adminModerateShared, ...communityKeys)
export const banSharing = dataAction(api.adminBanSharing, ...communityKeys)
