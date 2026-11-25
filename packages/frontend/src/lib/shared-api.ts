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
  GetConfig200,
  ListSharedParams,
  PublishSharedBody,
  EditSharedBody,
  ReportSharedBody,
  AdminListSharedParams,
  AdminModerateSharedBody,
} from '../generated/models/index.ts'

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

export const libraryOf = (config?: GetConfig200 | null | undefined) =>
  config?.shared && Array.isArray(config.shared.types) ? config.shared : null
export const libraryOn = (config?: GetConfig200 | null | undefined, user?: { id?: string; guest?: boolean } | null | undefined) =>
  !!user && !user.guest && !!libraryOf(config)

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
    getListSharedQueryOptions({
      ...(type ? { type } : {}),
      ...(q?.trim() ? { q: q.trim() } : {}),
      ...(sort ? { sort } : {}),
      ...(lang ? { lang } : {}),
      ...(mine ? { mine: '1' } : {}),
      ...(cursor ? { cursor } : {}),
      ...(ex ? { ex } : {}),
    }, mine ? undefined : { query: browseCache }),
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

// The canonical consent text of api/consent.ts. A server with a newer text shows its own words
// instead.
export const LIBRARY_CONSENT =
  'This is public to everyone on this server: everyone with an account here can see it, try it and copy it. Your name and the date go with it, always. Only share what is yours: something you made, recorded or have the right to pass on. The exercise pictures and animations of the built-in library are licensed and can never be shared. You can stop sharing any time; copies people already took stay with them.'
// the test holds the two together.
export const libraryConsentWords = (consent?: { text?: string } | null | undefined) =>
  consent && consent.text && consent.text !== LIBRARY_CONSENT
    ? consent.text
    : 'This is public to everyone on this server: everyone with an account here can see it, try it and copy it. Your name and the date go with it, always. Only share what is yours: something you made, recorded or have the right to pass on. The exercise pictures and animations of the built-in library are licensed and can never be shared. You can stop sharing any time; copies people already took stay with them.'

export const REPORT_REASONS: NonNullable<ReportSharedBody['reason']>[] = [
  'spam',
  'offensive',
  'not-theirs',
  'licensed',
  'personal',
  'other',
]
export const reasonLabel = (reason: string): string => {
  const labels: Record<string, string> = {
    spam: 'Spam',
    offensive: 'Rude or not okay',
    'not-theirs': 'Not theirs to share',
    licensed: 'openGym animation or other licensed stuff',
    personal: 'Personal data',
    other: 'Something else',
  }
  return labels[reason] || reason
}

/** A refusal from these routes, in the app's words. */
export function sharedError(
  e?:
    | {
        code?: string
        message?: string
        body?: { maxMB?: number; maxSec?: number }
        maxMB?: number
        maxSec?: number
      }
    | null
    | undefined,
) {
  switch (e?.code) {
    case 'sharing-off':
      return 'This server has no community library.'
    case 'not-found':
      return 'That one is not in the community any more.'
    case 'banned':
      return 'Sharing is paused for your account on this server. Questions? Ask the admin.'
    case 'consent-own':
      return 'Tick that it is yours to share first.'
    case 'consent-outdated':
      return 'The sharing text changed. Have a quick read and try again.'
    case 'media-blocked':
      return 'That file can never be shared here. Pictures and animations from the built-in library are licensed.'
    case 'media-metadata':
      return 'That file still carries hidden details like a location. Add it again in the app and share the new copy.'
    case 'media-webm':
      return 'Please share this video as an MP4.'
    case 'media-too-large':
      return `Too big to share. Up to ${e?.body?.maxMB ?? e?.maxMB ?? '?'} MB here.`
    case 'media-too-long':
      return `Too long to share. Sounds go up to ${e?.body?.maxSec ?? e?.maxSec ?? 30} s here.`
    case 'media-quota':
      return 'Your space for photos and videos is full.'
    case 'quota':
      return 'Your space for shared things is full. Stop sharing something first.'
    case 'too-many':
      return 'You shared as many of these as this server takes.'
    case 'already-reported':
      return 'You reported this one already. Thanks.'
    case 'own-item':
      return 'That one is yours.'
    case 'rate-limited':
      return 'Easy there. Try again in a few minutes.'
    case 'rev-mismatch':
      return 'It changed in the meantime. Open it again.'
    case 'withdrawn':
      return 'That is not shared any more.'
  }
  return e?.message || 'That did not work. Try again in a moment.'
}
