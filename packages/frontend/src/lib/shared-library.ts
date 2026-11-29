import type { GetConfig200, ReportSharedBody } from '../generated/models/index.ts'
import { fmtDate, isoOf } from './format.ts'

export const sharedDay = (ms?: number) => fmtDate(isoOf(new Date(ms || 0)))

export const libraryOf = (config?: GetConfig200 | null) =>
  config?.shared && Array.isArray(config.shared.types) ? config.shared : null
export const libraryOn = (config?: GetConfig200 | null, user?: { id?: string; guest?: boolean } | null) =>
  !!user && !user.guest && !!libraryOf(config)

// The canonical consent text of api/consent.ts. A server with a newer text shows its own words
// instead.
export const LIBRARY_CONSENT =
  'This is public to everyone on this server: everyone with an account here can see it, try it and copy it. Your name and the date go with it, always. Only share what is yours: something you made, recorded or have the right to pass on. The exercise pictures and animations of the built-in library are licensed and can never be shared. You can stop sharing any time; copies people already took stay with them.'
// the test holds the two together.
export const libraryConsentWords = (consent?: { text?: string } | null) =>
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
  e?: {
    code?: string
    message?: string
    body?: { maxMB?: number; maxSec?: number }
    maxMB?: number
    maxSec?: number
  } | null,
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

export const sharedErrorFields = (error: unknown): Parameters<typeof sharedError>[0] =>
  error != null && typeof error === 'object' ? error : null
