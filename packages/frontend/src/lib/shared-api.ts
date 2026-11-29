// The community library of the server this profile is signed in to (docs/dev/SHARED-LIBRARY-API.md):
// browse what people shared, share one of your own after a consent, take a copy, report. Only a
// signed-in profile on a server whose config carries `shared` (LIBRARY=on) ever gets here, so
// guests and phones on their own never call any of it.
import { apiBlob } from './api.ts'
import { queryClient } from './query-client.ts'
import {
  getListSharedQueryOptions,
  getGetSharedQueryOptions,
  getAdminListSharedQueryOptions,
  publishShared as publish,
  editShared as edit,
  withdrawShared as withdraw,
  importShared as importItem,
  reportShared as report,
  adminModerateShared,
  adminBanSharing,
} from '../generated/api.ts'
import type {
  ListSharedParams,
  PublishSharedBody,
  EditSharedBody,
  ReportSharedBody,
  AdminListSharedParams,
  AdminModerateSharedBody,
} from '../generated/models/index.ts'

export {
  libraryOf,
  libraryOn,
  libraryConsentWords,
  LIBRARY_CONSENT,
  REPORT_REASONS,
  reasonLabel,
  sharedError,
} from './shared-library.ts'

// Short-lived browsing results. Moderation and the owner's management list fetch fresh.
const browseCache = { staleTime: 15_000, gcTime: 60_000 }

async function changed<T>(request: Promise<T>): Promise<T> {
  const result = await request
  await queryClient.invalidateQueries({
    predicate: (query) => {
      const url = query.queryKey[0]
      return typeof url === 'string' && (url.startsWith('/api/shared') || url.startsWith('/api/admin/shared'))
    },
  })
  return result
}

export function listShared({
  type,
  q,
  sort = 'new',
  lang,
  mine,
  cursor,
  ex,
}: Omit<ListSharedParams, 'mine'> & { mine?: boolean } = {}) {
  return queryClient.fetchQuery(
    getListSharedQueryOptions(
      {
        ...(type ? { type } : {}),
        ...(q?.trim() ? { q: q.trim() } : {}),
        ...(sort ? { sort } : {}),
        ...(lang ? { lang } : {}),
        ...(mine ? { mine: '1' } : {}),
        ...(cursor ? { cursor } : {}),
        ...(ex ? { ex } : {}),
      },
      mine ? undefined : { query: browseCache },
    ),
  )
}
export const getShared = (id: string) => queryClient.fetchQuery(getGetSharedQueryOptions(id, { query: browseCache }))
export const publishShared = (body: PublishSharedBody) => changed(publish(body))
export const editShared = (id: string, rev: number, body: EditSharedBody) =>
  changed(edit(id, { ...body, rev }, { headers: { 'If-Match': String(rev) } }))
export const withdrawShared = (id: string) => changed(withdraw(id))
export const importShared = (id: string) => changed(importItem(id, {}))
export const reportShared = (id: string, reason: ReportSharedBody['reason'], note?: string) =>
  changed(report(id, { reason, note }))
export const sharedMediaBlob = (hash: string, size?: number) =>
  apiBlob('/api/shared/media/' + hash, { expectSize: size })

export const adminShared = ({
  status,
  reported,
  type,
}: Omit<AdminListSharedParams, 'reported'> & { reported?: boolean } = {}) =>
  queryClient.fetchQuery(
    getAdminListSharedQueryOptions({
      ...(status ? { status } : {}),
      ...(reported ? { reported: '1' } : {}),
      ...(type ? { type } : {}),
    }),
  )
export const moderateShared = (id: string, action: AdminModerateSharedBody['action'], reason: string) =>
  changed(adminModerateShared(id, { action, reason }))
export const banSharing = (uid: string, banned: boolean, reason?: string) =>
  changed(adminBanSharing(uid, { banned, reason }))
