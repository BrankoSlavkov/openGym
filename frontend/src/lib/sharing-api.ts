// Trainer & gym sharing (docs/TRAINERS.md): the member's side of /api/sharing, plus the pure
// helpers the Settings page renders with. Only signed-in profiles on a server with TRAINERS on
// ever reach this (config.trainers), so nothing here runs for guests or phones on their own.
import { queryClient } from './query-client.ts'
import {
  getSharingOverviewQueryOptions,
  getSharingOverviewQueryKey,
  getSharingLogQueryKey,
  getSharingLogQueryOptions,
  getSharingExportQueryOptions,
  sharingCode,
  sharingConnect,
  sharingDecline,
  sharingDisconnect,
  sharingLeave,
  sharingUpdate,
} from '../generated/api.ts'
import type { GetConfig200, SharingConnectBody, SharingUpdateBody } from '../generated/models/index.ts'
import type { ApiError } from './api.ts'
import { CATEGORIES, LEVELS, rank } from './sharing-scopes.ts'

async function changed<T>(request: Promise<T>): Promise<T> {
  const result = await request
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: getSharingOverviewQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getSharingLogQueryKey() }),
  ])
  return result
}

export const sharingOn = (config: GetConfig200 | null | undefined) => !!config?.trainers?.on
export const getSharing = () => queryClient.fetchQuery(getSharingOverviewQueryOptions())
export const checkCode = (code: string) => sharingCode({ code })
export const connectTrainer = ({
  code,
  scopes,
  leadScopes,
  consent,
  lang,
}: SharingConnectBody & {
  consent: NonNullable<SharingConnectBody['consent']>
}) => changed(sharingConnect({ code, scopes, leadScopes, consent: { v: consent.v, hash: consent.hash }, lang }))
export const declineCode = (code: string) => changed(sharingDecline({ code }))
export const updateGrant = ({
  id,
  scopes,
  consent,
  lang,
}: SharingUpdateBody & {
  consent: NonNullable<SharingUpdateBody['consent']>
}) => changed(sharingUpdate({ id, scopes, consent: { v: consent.v, hash: consent.hash }, lang }))
export const disconnectGrant = (id: string) => changed(sharingDisconnect({ id }))
export const leaveGym = (gymId: string) => changed(sharingLeave({ gymId }))
export const sharingLog = (before?: number | null) =>
  queryClient.fetchQuery(getSharingLogQueryOptions({ limit: 50, ...(before ? { before } : {}) }))
export const sharingExport = () => queryClient.fetchQuery(getSharingExportQueryOptions())

// The words for each category and level.
export const categoryLabel = (id: string): string => {
  const labels: Record<string, string> = {
    metrics: 'Key numbers',
    workouts: 'Workouts',
    plans: 'Plans & routines',
    bodyweight: 'Body weight',
    measurements: 'Body measurements',
    photos: 'Progress photos',
    notes: 'Notes',
    nutrition: 'Nutrition',
  }
  return labels[id] || id
}
export const levelLabel = (level: string): string => {
  const labels: Record<string, string> = {
    off: 'Off',
    view: 'See',
    suggest: 'Suggest',
    apply: 'Change directly',
  }
  return labels[level] || level
}

/** The levels one category can be set to, never past `cap` (the gym lead row: view). */
export function levelsFor(catId: string, cap = 'apply') {
  const max = CATEGORIES.find((c) => c.id === catId)?.max || 'view'
  return LEVELS.filter((lv) => rank(lv) <= Math.min(rank(max), rank(cap)))
}

/** "Workouts, Body weight": the categories at exactly `level` or (with `atLeast`) above it. */
export function summarize(scopes: Record<string, string> | null | undefined, level: string, atLeast = false) {
  return CATEGORIES.filter((c) => (atLeast ? rank(scopes?.[c.id]) >= rank(level) : scopes?.[c.id] === level))
    .map((c) => categoryLabel(c.id))
    .join(', ')
}

// The canonical consent text of api/consent.ts. When
// the server's text is a newer one than this copy knows, the page shows the server's own words.
export const TRAINER_CONSENT =
  'You are letting this trainer see the categories marked here, and change the ones marked suggest or apply. If the trainer works for a gym, its gym lead sees the categories in the gym lead row, never more than view. You can change this or disconnect any time, and it stops working the moment you do. Every look and every change is written to your sharing log, which only you can read.'
export const consentWords = (consent: { text?: string } | null | undefined) =>
  consent?.text === TRAINER_CONSENT ? TRAINER_CONSENT : consent?.text || ''

/** One line of the sharing log as a sentence. A deleted trainer reads as "A former trainer". */
type LogPerson = { name?: string; kind?: string }
export type SharingLogEntry = { ev?: string; actor?: LogPerson; peer?: LogPerson; cat?: string }
export function logLine(e: SharingLogEntry | null | undefined): string {
  const who = (p: LogPerson | undefined) => (p?.name ? p.name : p?.kind === 'gym' ? 'a gym' : 'A former trainer')
  switch (e?.ev) {
    case 'grant.create':
      return `You connected ${who(e.peer)}`
    case 'grant.accept':
      return `${who(e.actor)} said yes`
    case 'grant.decline':
      return `${who(e.actor)} said no`
    case 'grant.update':
      return 'You changed what you share'
    case 'grant.end':
      return e.actor?.kind === 'self'
        ? `You ended the connection with ${who(e.peer)}`
        : `${who(e.actor)} ended the connection`
    case 'gym.lead':
      return `You joined ${who(e.peer)}`
    case 'gym.leave':
      return `You left ${who(e.peer)}`
    case 'invite.decline':
      return `You said not now to ${who(e.peer)}`
    case 'access':
      return `${who(e.actor)} looked at ${categoryLabel(e.cat || '')}`
    case 'data.admin-view':
      return 'An admin opened your training data'
    case 'gym.join':
      return `You joined ${who(e.peer)}`
    case 'grant.private':
      return `You kept ${who(e.peer)} as a private trainer`
    case 'trainer.left-gym':
      return `${who(e.actor)} left ${who(e.peer)}`
    case 'trainer.change':
      return `${who(e.actor)} changed your training`
    case 'trainer.undo':
      return `You undid a change by ${who(e.peer)}`
    case 'trainer.comment':
      return `${who(e.actor)} commented on a workout`
    case 'suggest.new':
      return `${who(e.actor)} sent you a suggestion`
    case 'suggest.accept':
      return `You took a suggestion from ${who(e.peer)}`
    case 'suggest.decline':
      return `You turned down a suggestion from ${who(e.peer)}`
    // Scoped tokens (Settings → API tokens): a look reads like anyone's ("Claude looked at Workouts").
    case 'token.create':
      return `You made the token ${who(e.peer)}`
    case 'token.end':
      return `The token ${who(e.peer)} was revoked`
    case 'token.write':
      return `The token ${who(e.actor)} changed ${categoryLabel(e.cat || '')}`
    default:
      return e?.ev || ''
  }
}

/** Why a request came back refused, in the app's words. */
export function sharingError(e: Pick<ApiError, 'data' | 'message'> | null | undefined) {
  const code = e?.data?.code
  if (code === 'code-invalid') return 'That code is wrong, used up or expired.'
  if (code === 'code-paused' || code === 'rate-limited') return 'Too many tries. Give it a few minutes.'
  if (code === 'self') return 'That is your own code.'
  if (code === 'already-connected') return 'You are already connected to this trainer.'
  if (code === 'nothing-shared') return 'Share at least one thing, or tap Not now.'
  return e?.message || 'Something went wrong.'
}
