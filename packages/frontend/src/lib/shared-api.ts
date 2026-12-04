// The community library of the server this profile is signed in to (docs/dev/SHARED-LIBRARY-API.md):
// browse what people shared, share one of your own after a consent, take a copy, report. Only a
// signed-in profile on a server whose config carries `shared` (LIBRARY=on) ever gets here, so
// guests and phones on their own never call any of it.
import { apiBlob } from './api.ts'
import { queryClient } from './query-client.ts'
import {
  listShared as list,
  getShared as get,
  publishShared as publish,
  editShared as edit,
  withdrawShared as withdraw,
  importShared as importItem,
  reportShared as report,
} from '../generated/fetch.ts'
import type {
  ListSharedParams,
  PublishSharedBody,
  EditSharedBody,
  ReportSharedBody,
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
  const params: ListSharedParams = {
    ...(type ? { type } : {}),
    ...(q?.trim() ? { q: q.trim() } : {}),
    ...(sort ? { sort } : {}),
    ...(lang ? { lang } : {}),
    ...(mine ? { mine: '1' } : {}),
    ...(cursor ? { cursor } : {}),
    ...(ex ? { ex } : {}),
  }
  return queryClient.fetchQuery({
    queryKey: ['/api/shared', params],
    queryFn: ({ signal }) => list(params, { signal }),
    ...(mine ? {} : browseCache),
  })
}
export const getShared = (id: string) =>
  queryClient.fetchQuery({
    queryKey: [`/api/shared/${id}`],
    queryFn: ({ signal }) => get(id, { signal }),
    ...browseCache,
  })
export const publishShared = (body: PublishSharedBody) => changed(publish(body))
export const editShared = (id: string, rev: number, body: EditSharedBody) =>
  changed(edit(id, { ...body, rev }, { headers: { 'If-Match': String(rev) } }))
export const withdrawShared = (id: string) => changed(withdraw(id))
export const importShared = (id: string) => changed(importItem(id, {}))
export const reportShared = (id: string, reason: ReportSharedBody['reason'], note?: string) =>
  changed(report(id, { reason, note }))
export const sharedMediaBlob = (hash: string, size?: number) =>
  apiBlob('/api/shared/media/' + hash, { expectSize: size })
