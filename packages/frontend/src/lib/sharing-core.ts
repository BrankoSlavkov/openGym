import type { ApiError } from './api.ts'
import type { GetConfig200 } from '../generated/models/index.ts'
import { CATEGORIES, LEVELS, rank } from './sharing-scopes.ts'
import { categoryLabel } from './sharing-labels.ts'

export const sharingOn = (config?: GetConfig200 | null) => !!config?.trainers?.on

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
export const consentWords = (consent?: { text?: string } | null) =>
  consent?.text === TRAINER_CONSENT ? TRAINER_CONSENT : consent?.text || ''

/** One line of the sharing log as a sentence. A deleted trainer reads as "A former trainer". */
type LogPerson = { name?: string; kind?: string }
type SharingLogEntry = { ev?: string; actor?: LogPerson; peer?: LogPerson; cat?: string }
export function logLine(e?: SharingLogEntry | null): string {
  const who = (p?: LogPerson) => (p?.name ? p.name : p?.kind === 'gym' ? 'a gym' : 'A former trainer')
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
export function sharingError(e?: Pick<ApiError, 'data' | 'message'> | null) {
  const code = e?.data?.code
  if (code === 'code-invalid') return 'That code is wrong, used up or expired.'
  if (code === 'code-paused' || code === 'rate-limited') return 'Too many tries. Give it a few minutes.'
  if (code === 'self') return 'That is your own code.'
  if (code === 'already-connected') return 'You are already connected to this trainer.'
  if (code === 'nothing-shared') return 'Share at least one thing, or tap Not now.'
  return e?.message || 'Something went wrong.'
}
