// Sign in with the server's identity provider (OIDC, #130). The server does the protocol
// (api/oidc/); in a browser this only leaves for /api/oidc/start and reads what the callback
// put in the address bar on the way back.
import { appBase } from './app-base.ts'
import type { GetConfig200 } from '../generated/models/index.ts'

type OidcConfig = Pick<GetConfig200, 'oidc'> | null | undefined
export const oidcOn = (config: OidcConfig) => !!config?.oidc
export const oidcOnly = (config: OidcConfig) => !!config?.oidc?.only
export const oidcLabel = (config: OidcConfig) => config?.oidc?.label || 'SSO'

// The route, relative to wherever the app is served (a subpath install included).
export const startUrl = (mode = 'web') =>
  appBase() + 'api/oidc/start' + (mode === 'web' ? '' : '?mode=' + encodeURIComponent(mode))

/** Leaves for the provider. `mode`: 'web', 'reauth' (confirm it is you), or a link URL from the server. */
export function startWebSignIn(mode = 'web', go = (url: string) => window.location.assign(url)) {
  go(mode.startsWith('/api/') ? appBase() + mode.slice(1) : startUrl(mode))
}

// What the last trip to the provider came back with, read once at boot and kept for the screen
// that says so (Login, Settings). The address bar is tidied straight away, so a reload or a
// shared link never says it again.
type OidcArrival = { error: string; ok?: never } | { ok: string; error?: never }
let arrival: OidcArrival | null = null
export function takeOidcReturn(
  loc: Pick<Location, 'search' | 'pathname' | 'hash'> | null = typeof location !== 'undefined' ? location : null,
  hist: Pick<History, 'state' | 'replaceState'> | null = typeof history !== 'undefined' ? history : null,
) {
  if (!loc || !loc.search) return null
  const q = new URLSearchParams(loc.search)
  const ok = q.get('oidc'),
    err = q.get('oidc-error')
  if (err) arrival = { error: err.slice(0, 40) }
  else if (ok) arrival = { ok: ok.slice(0, 40) }
  else return null
  q.delete('oidc')
  q.delete('oidc-error')
  const rest = q.toString()
  try {
    hist?.replaceState(hist.state, '', loc.pathname + (rest ? '?' + rest : '') + (loc.hash || ''))
  } catch {
    /* the address stays, nothing else breaks */
  }
  return arrival
}
export const oidcArrival = () => arrival
export const clearOidcArrival = () => {
  arrival = null
}

/** Why the provider sign-in did not work, in the UI language. `label` names the provider. */
export function oidcErrorText(code: unknown, label = 'SSO') {
  switch (code) {
    case 'group':
      return `${label} let you in, but this server only takes certain groups. Ask whoever runs it to add you.`
    case 'link-needed':
      return `A profile here already uses that e-mail. Sign in to it another way, then link ${label} in Settings.`
    case 'invite':
      return `This server is invite-only and ${label} alone does not get you in. Ask whoever runs it.`
    case 'disabled':
      return 'This account has been disabled.'
    case 'cancelled':
      return 'Sign-in cancelled. No harm done.'
    case 'taken':
      return `That ${label} account is already linked to another profile here.`
    case 'already-linked':
      return `This profile is already linked to a ${label} account.`
    case 'wrong-account':
      return `That was a different ${label} account than the one linked to this profile.`
    case 'link-expired':
    case 'state':
      return 'That sign-in took too long or came from another tab. Give it another go.'
    case 'throttled':
      return 'Too many attempts. Try again in a minute.'
    case 'oidc-only':
      return `This server signs people in with ${label}.`
    case 'token':
      return `${label} sent back something we could not verify, so nobody was signed in. If it keeps happening, the admin page shows why.`
    default:
      return `${label} could not be reached. Try again in a moment.`
  }
}

/** What a good arrival says. */
export function oidcOkText(code: unknown, label = 'SSO') {
  if (code === 'linked') return `Linked. You can sign in with ${label} from now on.`
  if (code === 'confirmed') return 'Confirmed. Go ahead.'
  return null
}
