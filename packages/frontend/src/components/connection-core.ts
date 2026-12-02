// The connection to the server in words, shared by the React and Solid sides (migration-plan.md,
// A3): what the persistent indicator (SyncBanner.solid.tsx), the "Server & sync" block in Settings
// and the question a sign-out asks (OwedSheet.solid.tsx) say and offer. The store decides the state
// (useStore.ts, `sync`, see statusOf there); this file only words it. No framework here.
import { useStore, type SignOutResult, type StoreState, type SyncInfo } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { webauthnOK } from '../lib/api.ts'
import { DEMO } from '../lib/demo.ts'
import { passwordOn } from '../lib/password-on.ts'
import type { AppState } from '../lib/domain-types.ts'

export const toast = (m: string) => useUI.getState().toast(m)
// Whether this instance offers passwords (#118).
export const pwOn = () => passwordOn(useStore.getState?.()?.config)
// Whether this browser has a way to sign in at all: a passkey, or a password on an instance that
// offers one, which is also what a browser without passkey support has left.
export const canSignIn = () => webauthnOK() || pwOn()

// "gym.example.com" out of the base URL the store keeps (a subpath stays: it is part of which
// server this is). Anything unparseable is shown as it is.
export const hostOf = (base: string) => {
  try {
    const u = new URL(base)
    return u.host + u.pathname.replace(/\/$/, '')
  } catch {
    return base || ''
  }
}

// Whether the device says it has a network at all. fetch fails the same way with no network and
// for a server that is down: only this tells "offline" from "your server".
export const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false

/* One state of `sync`, in words:
     tone    'ok' | 'wait' | 'off' | 'bad' | 'quiet': the colour, from fine to deliberate local use
     line    the short status line: Settings, and the toast after "Sync now"
     banner  the sentence the persistent indicator shows, or null when there is nothing to say
     action  what the indicator offers: 'retry' | 'signin' | null
   `online` whether the device has a network, which decides whether "offline" is the device or the
   server. Every state that is not 'ok' says the changes are kept on this device: that is the one
   thing the person needs to hear first. */
export type ConnectionTone = 'ok' | 'wait' | 'off' | 'bad' | 'quiet'
export type ConnectionAction = 'retry' | 'signin'
/** One state of `sync`, in words (see above). */
export interface ConnectionView {
  tone: ConnectionTone
  icon: string
  line: string
  banner: string | null
  action: ConnectionAction | null
  /** The indicator's button word; null for none, absent for the action's own. */
  label?: string | null
}
export function connectionView(
  sync: SyncInfo | null | undefined,
  { online = isOnline() }: { online?: boolean } = {},
): ConnectionView | null {
  if (!sync) return null
  const err: Partial<NonNullable<SyncInfo['lastError']>> = sync.lastError || {}
  // A device that says it has no network is offline whatever the last request found: said the
  // moment it goes, not at the next sync attempt, which may be a poll away. Only the states that
  // claim a working connection give way; a refusal or an error keeps its own words.
  const status = !online && (sync.status === 'ok' || sync.status === 'pending') ? 'offline' : sync.status
  switch (status) {
    case 'ok':
      return { tone: 'ok', icon: 'cloud', line: 'All synced', banner: null, action: null }
    case 'pending': // the sentence already says "tap to retry": no second word for it
      return {
        tone: 'wait',
        icon: 'reset',
        line: 'Waiting to sync',
        banner: 'Not synced yet. Tap to retry.',
        action: 'retry',
        label: null,
      }
    // A sign-in's question about this device's workouts is still open (useStore adoptProfile):
    // nothing syncs until it is answered, and "retry" (Sync now) asks it again.
    case 'held':
      return {
        tone: 'wait',
        icon: 'reset',
        line: 'Waiting for your answer about this device’s workouts',
        banner: 'Nothing syncs until you say whether this device’s workouts go into your profile. Tap to answer.',
        action: 'retry',
        label: null,
      }
    case 'offline':
      if (online)
        return {
          tone: 'off',
          icon: 'cloudSlash',
          action: 'retry',
          line: err.code === 'timeout' ? 'The server did not answer in time.' : 'The server cannot be reached',
          banner: sync.pending
            ? 'Your server can’t be reached. Your changes are saved on this device and sync once it answers again.'
            : 'Your server can’t be reached. Showing the last copy synced with it.',
        }
      return {
        tone: 'off',
        icon: 'cloudSlash',
        action: 'retry',
        line: err.code === 'timeout' ? 'The server did not answer in time.' : 'Offline. The server can’t be reached',
        banner: sync.pending
          ? 'Offline. Your changes are saved on this device and sync when you’re back online.'
          : 'Offline. Showing the last copy synced with the server.',
      }
    case 'error':
      return err.code === 'bad-response'
        ? {
            tone: 'bad',
            icon: 'warning',
            action: 'retry',
            line: `Not a RepLedger answer (HTTP ${err.status})`,
            banner: `Your server’s address answered with something other than RepLedger (HTTP ${err.status}). Your changes are kept here.`,
          }
        : {
            tone: 'bad',
            icon: 'warning',
            action: 'retry',
            line: `Server error (HTTP ${err.status})`,
            banner: `Your server answered with an error (HTTP ${err.status}). Your changes are kept here.`,
          }
    case 'auth':
      return {
        tone: 'bad',
        icon: 'lock',
        action: 'signin',
        line: 'The server refuses this browser',
        banner: 'Your server no longer accepts this browser. Your changes are kept here.',
      }
    // 'local': no server, a guest. A guest is on a server it could sign in to, so it hears that
    // its data stays in this browser.
    default:
      return {
        tone: 'quiet',
        icon: 'lock',
        action: canSignIn() ? 'signin' : null,
        line: 'Guest mode: your data lives only in this browser.',
        banner: 'Guest mode: your data lives only in this browser.',
      }
  }
}

// The word on the indicator's button: the view's own `label` when it has one (null for none),
// else the action's.
const ACTION_LABEL: Record<ConnectionAction, string> = { retry: 'Try again', signin: 'Sign in' }
export const actionLabel = (view: ConnectionView) =>
  view.label !== undefined ? view.label : (view.action && ACTION_LABEL[view.action]) || null

// The icon tint of each tone in Settings.
export const TINT: Record<ConnectionTone, string> = {
  ok: 'var(--green)',
  wait: 'var(--orange)',
  off: 'var(--grey)',
  bad: 'var(--red)',
  quiet: 'var(--grey)',
}

// "Sync now": whatever is waiting goes, the server's copy is checked, and the answer is said.
export async function syncNowWithToast() {
  const sync = await useStore.getState().syncNow()
  const view = connectionView(sync)
  if (view) toast(view.line)
  return sync
}

/* ------------------------------------------------------------- the indicator ----------------- */

// How long a change may sit unsent while the server is reachable before it is worth a word: the
// push after an edit, or the one boot owes, lands well within this, and saying "not synced" for
// every one of them would only teach people to ignore the line.
export const PENDING_GRACE_MS = 5000

// "Show connection status" (#369, #330): on by default, and an older profile without the key
// reads as on. Off hides the banner, while Home and Settings still indicate sync problems.
export const showsConnection = (S: AppState | null | undefined) => S?.connStatus !== false

// The guest can hide the "no server" line without hiding sync warnings.
export const showsLocalLine = (S: AppState | null | undefined) => S?.connLocal !== false

// Whether the indicator would say its line. Signed out on the web, the sign-in screen is the whole
// app: it hears only that the server ended the session, and that the changes are still here. The
// public demo has no server by design and says so itself; it never shows there.
export const connectionShows = (
  view: ConnectionView | null,
  o: { user: boolean; guest: boolean; status: SyncInfo['status'] | undefined; waited: boolean },
) => !DEMO && !!view?.banner && (o.user || o.guest || o.status === 'auth') && (o.status !== 'pending' || o.waited)

// A problem worth a dot while the banner is off: offline, the server unreachable or answering with
// an error, refusing this device, a sign-in question still open, or changes waiting past the grace.
export const isTroubleTone = (view: ConnectionView | null) =>
  view?.tone === 'off' || view?.tone === 'bad' || view?.tone === 'wait'

/* ------------------------------------------------------- leaving the server ------------------ */
/** Which way of leaving: Sign out, or Sign out everywhere. */
export type LeaveKind = 'signout' | 'everywhere'
type LeaveOptions = { force?: boolean }
export const LEAVE: Record<
  LeaveKind,
  { run: (st: StoreState, o?: LeaveOptions) => Promise<SignOutResult>; anyway: () => string; failed: () => string }
> = {
  signout: {
    run: (st, o) => st.signOut(o),
    anyway: () => 'Sign out anyway',
    failed: () => 'Couldn’t sign out. You’re still signed in.',
  },
  everywhere: {
    run: (st, o) => st.signOutAll(o),
    anyway: () => 'Sign out anyway',
    failed: () => 'Couldn’t sign out everywhere. You’re still signed in.',
  },
}
export async function attemptLeave(kind: LeaveKind, opts?: LeaveOptions) {
  try {
    return await LEAVE[kind].run(useStore.getState(), opts)
  } catch {
    // only a local failure lands here (signOut swallows a failed logout request); each says which action it was
    toast(LEAVE[kind].failed())
    return null
  }
}
/** The backup exports a leaving sheet offers, and what runs once the device has left. */
export interface LeaveServerOptions {
  exportBackup: () => unknown
  exportBackupZip?: () => unknown
  done: (result: SignOutResult) => void
}
