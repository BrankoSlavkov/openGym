// More than one passkey on a profile, and the one-time code that adds one on another device (#95):
// the words and rules Settings → Account's Solid sheets share (migration-plan.md, D1; was
// Passkeys.tsx). The rules are the server's (api/passkeys-store.js, api/device-link.ts and the
// passkeys block in api/server.js): what needs proof, the last way in, how long a code lives. This
// only words them.
import type {
  DeviceLinkOptions200,
  PasskeyList,
  PasskeyListPasskeysItem,
  SessionUser,
} from '../../generated/models/index.ts'
import type { StoreUser } from '../../store/useStore.ts'
import { errorInfo } from '../../lib/error-info.ts'
import { passwordError } from '../password/password-core.ts'

export { dismissed } from '../password/password-core.ts'

// The account a sign-in answered with, as the store keeps it: one without an id is no answer.
export const signedInUser = (u: SessionUser | undefined): StoreUser => {
  if (!u || typeof u.id !== 'string') throw new Error('The server answered without a profile')
  return { ...u, id: u.id }
}
/** A redeem code as checked (POST /api/device-link/options), with the code and when it was checked. */
export type CheckedCode = DeviceLinkOptions200 & { code: string; at: number }

// How long a code lives (api/device-link.ts DEVICE_LINK_TTL_MS), for the sentence that says so.
export const LINK_MINUTES = 10
// The server keeps a creation challenge five minutes; one older than four is asked for again
// rather than risked on a prompt that then fails.
export const CHALLENGE_FRESH_MS = 4 * 60000

// The year only when it is not this one, so "Added … · Last used …" fits on one line.
const when = (iso: string) => {
  const d = new Date(iso)
  const year: Intl.DateTimeFormatOptions = d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}
  try {
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...year })
  } catch {
    return ''
  }
}
export const label = (p: PasskeyListPasskeysItem, i: number) => p.name || `Passkey ${i + 1}`
// "Added 3 Sep 2026 · Last used 22 Sep 2026" — a passkey from before either was recorded has none.
export const meta = (p: PasskeyListPasskeysItem) =>
  [p.created && `Added ${when(p.created)}`, p.lastUsed && `Last used ${when(p.lastUsed)}`].filter(Boolean).join(' · ')

export const LAST_WAY_IN = 'It is your only way in, so it cannot be removed until there is another.'

// The server's refusal in the UI language. The proof codes are the password sheet's; the rest
// are this feature's own (api/openapi.yaml, tag passkeys).
export function passkeyError(e: unknown) {
  const info = errorInfo(e)
  // The authenticator already holds one of this profile's passkeys (excludeCredentials).
  if (info.name === 'InvalidStateError') return 'This device already has a passkey for this profile.'
  switch (info.data?.code) {
    case 'last-way-in':
      return LAST_WAY_IN
    case 'passkey-limit':
      return 'This profile already has as many passkeys as it can hold.'
    case 'credential-exists':
      return 'This passkey already belongs to a profile.'
    case 'link-invalid':
      return 'That code is wrong, already used or expired. Make a new one on your other device.'
  }
  return passwordError(e)
}

// GET /api/account/passkeys: { passkeys, password, lastWayIn }, or null until it answers — and
// for as long as the answer is not a list, which is what a server from before #95 gives, so
// Settings on such a server simply has no passkey rows.
/** GET /api/account/passkeys once it is known to hold a list. */
export type PasskeyState = PasskeyList & { passkeys: PasskeyListPasskeysItem[] }
const isList = (r: PasskeyList | null | undefined): r is PasskeyState => Array.isArray(r?.passkeys)
export const listOf = (r: PasskeyList | null | undefined) => (isList(r) ? r : null)

/* Settings' account rows read the server as the screen opens. One that found the server down
   has nothing to show, and stayed missing until Settings was left and opened again, while the
   block above it already said "All synced". It asks again whenever the store hears from the
   server — a push or pull that landed, a check that found both sides in step — until it gets
   an answer. A refusal (a server from before the route, a 403) is an answer: asking again
   would only get the same one. */
export const notReached = (e: unknown) => {
  const { status } = errorInfo(e)
  return status == null || status >= 500
}
