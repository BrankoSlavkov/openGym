// The connection to the server, as the screens show it and act on it: the persistent indicator
// (SyncBanner.tsx), the "Server & sync" block in Settings, and the question a sign-out or a
// disconnect asks when the server has not got everything yet. The store decides the state
// (useStore.ts, `sync` — see statusOf there); this file only words it and offers what to do.
import { useEffect, useState } from 'react'
import { useStore, type KeptChange, type SignOutResult, type StoreState, type SyncInfo } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtAgo, changeCount } from '../lib/format.ts'
import { passkeyLogin, passkeyError, webauthnOK } from '../lib/api.ts'
import { errorInfo } from '../lib/error-info.ts'

import { syncMedia } from '../lib/media-sync.ts'
import { DEMO } from '../lib/demo.ts'
import { askAddDeviceData, menuSheet } from '../sheets.tsx'

import { passwordOn, openPasswordSignIn } from './PasswordAuth.tsx'
import { Section, Row, Button } from './ui.tsx'

const ui = () => useUI.getState()
const toast = (m: string) => ui().toast(m)
// Whether this browser has a way to sign in at all: a passkey, or a password on an instance that
// offers one (#118) — which is also what a browser without passkey support has left.
const pwOn = () => passwordOn(useStore.getState?.()?.config)
const canSignIn = () => webauthnOK() || pwOn()

// "gym.example.com" out of the base URL the store keeps (a subpath stays: it is part of which
// server this is). Anything unparseable is shown as it is.
const hostOf = (base: string) => {
  try {
    const u = new URL(base)
    return u.host + u.pathname.replace(/\/$/, '')
  } catch {
    return base || ''
  }
}

// Whether the device says it has a network at all. fetch fails the same way with no network and
// for a server that is down: only this tells "offline" from "your server".
const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false
// The same, for a screen that has to change its words when the network comes or goes.
export function useOnline() {
  const [online, setOnline] = useState(isOnline)
  useEffect(() => {
    const on = () => setOnline(isOnline())
    window.addEventListener('online', on)
    window.addEventListener('offline', on)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', on)
    }
  }, [])
  return online
}

/* One state of `sync`, in words:
     tone    'ok' | 'wait' | 'off' | 'bad' | 'quiet' — the colour, from fine to deliberate local use
     line    the short status line: Settings, and the toast after "Sync now"
     banner  the sentence the persistent indicator shows, or null when there is nothing to say
     action  what the indicator offers: 'retry' | 'signin' | null
   `online` whether the device has a
   network, which decides whether "offline" is the device or the server. Every state that is not
   'ok' says the changes are kept on this device — that is the one thing the person needs to hear
   first. */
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
    // nothing syncs until it is answered, and "retry" — Sync now — asks it again.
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
            line: `Not an openGym answer (HTTP ${err.status})`,
            banner: `Your server’s address answered with something other than openGym (HTTP ${err.status}). Your changes are kept here.`,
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

// "Sync now": whatever is waiting goes, the server's copy is checked, and the answer is said.
export async function syncNowWithToast() {
  const sync = await useStore.getState().syncNow()
  const view = connectionView(sync)
  if (view) toast(view.line)
  return sync
}

// A browser whose session ended, or a guest: the passkey sign-in, and the same account merges
// what this browser kept (adoptProfile). On an instance with passwords the sign-in sheet comes
// first, with the passkey one tap away on it: which of the two this account has is not
// something this browser can know.
export function signInAgain() {
  if (pwOn()) {
    openPasswordSignIn(webauthnOK() ? passkeySignIn : undefined)
    return
  }
  return passkeySignIn()
}
export async function passkeySignIn() {
  const st = useStore.getState()
  try {
    const u = await passkeyLogin()
    st.setUser(u, { adopt: true })
    await st.adoptProfile(askAddDeviceData)
    toast(`Welcome back, ${u.name}`)
  } catch (e) {
    const { name } = errorInfo(e)
    if (name !== 'NotAllowedError' && name !== 'AbortError') toast(passkeyError(e, 'Sign-in failed'))
  }
}

/* ---------------------------------------------------------- leaving the server ---------------
   Sign out and Sign out everywhere never wipe changes the server
   has not received (useStore.ts). When some are owed, the store refuses and says how many; this
   asks what to do: try again, export a backup, or go ahead anyway — which keeps the changes on
   the device until it reaches this server as this account again. `done(result)` runs once the
   device has actually left. */
/** Which way of leaving: Sign out, or Sign out everywhere. */
export type LeaveKind = 'signout' | 'everywhere'
type LeaveOptions = { force?: boolean }
const LEAVE: Record<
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
async function attempt(kind: LeaveKind, opts?: LeaveOptions) {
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
export async function leaveServer(kind: LeaveKind, { exportBackup, exportBackupZip, done }: LeaveServerOptions) {
  const r = await attempt(kind)
  if (!r) return
  if (r.owed && !r.stashed) {
    ui().openSheet(
      (close) => (
        <OwedSheet
          kind={kind}
          count={r.count}
          media={r.media || 0}
          exportBackup={exportBackup}
          exportBackupZip={exportBackupZip}
          done={done}
          close={close}
        />
      ),
      { kind: 'center', locked: true },
    )
    return
  }
  done(r)
}

// `media`: photos or videos of custom exercises the server has not confirmed (useStore
// unsyncedChanges). They are owed like any change, so the sheet names them; while there are any,
// its export writes the backup with them (the plain JSON would leave exactly those out).
export interface OwedSheetProps extends LeaveServerOptions {
  kind: LeaveKind
  count?: number | null
  media?: number
  close: () => void
}
export function OwedSheet({
  kind,
  count: count0,
  media: media0 = 0,
  exportBackup,
  exportBackupZip,
  done,
  close,
}: OwedSheetProps) {
  const sync = useStore((s) => s.sync)
  const [count, setCount] = useState(count0)
  const [media, setMedia] = useState(media0)
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState(false)
  const view = connectionView(sync)
  // Refused because the server no longer takes this session: trying again cannot work, and
  // signing in again brings the changes to the server.
  const refused = sync?.status === 'auth'
  const finish = (r: SignOutResult) => {
    close()
    done(r)
  }
  const retry = async () => {
    setBusy(true)
    await useStore.getState().syncNow()
    // Past the refusals too, as the Settings row does: a proxy's limit or the server's caps may
    // have been fixed since, and a file refused for good would otherwise hold this sheet open on
    // every try.
    await syncMedia({ force: true, retryRejected: true })
    const r = await attempt(kind)
    setBusy(false)
    if (!r) return
    if (!r.owed || r.stashed) return finish(r)
    setCount(r.count)
    setMedia(r.media || 0)
    setTried(true)
  }
  const anyway = async () => {
    setBusy(true)
    const r = await attempt(kind, { force: true })
    setBusy(false)
    if (!r) return
    if (r.owed && !r.stashed) {
      toast('Couldn’t keep a copy of the changes on this device. Nothing was removed.')
      return
    }
    finish(r)
  }
  return (
    <div style={{ textAlign: 'center', padding: '4px 0' }}>
      <h3 style={{ marginBottom: 8 }}>Not everything is on your server yet</h3>
      {(count !== 0 || !media) && (
        <div style={{ marginBottom: 6, fontWeight: 600 }}>
          {count != null && count > 0
            ? `Not on your server yet: ${changeCount(count)}`
            : 'Some changes on this device have not reached your server.'}
        </div>
      )}
      {media > 0 && (
        <div style={{ marginBottom: 6, fontWeight: 600 }}>
          {media === 1
            ? `${media} photo or video has not reached your server yet.`
            : `${media} photos or videos have not reached your server yet.`}
        </div>
      )}
      {(tried || refused) && view && (
        <div className="small" style={{ color: 'var(--red)', marginBottom: 6 }}>
          {view.line}
        </div>
      )}
      {/* It names the button below it: Try again, or Sign in where the server refuses. */}
      <div className="muted small" style={{ marginBottom: 18, lineHeight: 1.5 }}>
        {refused
          ? 'Sign in again, or export a backup first. Going ahead anyway keeps a copy of these changes on this device until it connects to this server as this account again. Then they’re added back.'
          : 'Try again, or export a backup first. Going ahead anyway keeps a copy of these changes on this device until it connects to this server as this account again. Then they’re added back.'}
      </div>
      {refused && canSignIn() && (
        <>
          <button
            className="btn primary"
            disabled={busy}
            onClick={() => {
              close()
              void signInAgain()
            }}
          >
            {pwOn() ? 'Sign in' : 'Sign in with passkey'}
          </button>
          <div style={{ height: 8 }} />
        </>
      )}
      {!refused && (
        <>
          <button className="btn primary" disabled={busy} onClick={retry}>
            {busy ? 'Syncing…' : 'Try again'}
          </button>
          <div style={{ height: 8 }} />
        </>
      )}
      {media > 0 && exportBackupZip ? (
        <Button icon="share" disabled={busy} onClick={exportBackupZip}>
          {'Export with photos & videos (.zip)'}
        </Button>
      ) : (
        <Button icon="share" disabled={busy} onClick={exportBackup}>
          Export backup (JSON)
        </Button>
      )}
      <div style={{ height: 8 }} />
      <button className="btn danger" disabled={busy} onClick={anyway}>
        {LEAVE[kind].anyway()}
      </button>
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" disabled={busy} onClick={close}>
        Cancel
      </Button>
    </div>
  )
}

/* ---------------------------------------------------------------- Settings ------------------- */
const TINT: Record<ConnectionTone, string> = {
  ok: 'var(--green)',
  wait: 'var(--orange)',
  off: 'var(--grey)',
  bad: 'var(--red)',
  quiet: 'var(--grey)',
}

// Settings → "Server & sync", for a signed-in browser: which server, which account, how things
// stand, since when, what is still waiting, and "Sync now".
export function ServerSyncSection() {
  const user = useStore((s) => s.user)
  const sync = useStore((s) => s.sync)
  useStore((s) => s.S) // the count of waiting changes follows every edit
  useStore((s) => s.config) // whether "Sign in" may offer a password
  const unsynced = useStore((s) => s.unsyncedChanges)
  const online = useOnline()
  const [busy, setBusy] = useState(false)
  // "Last synced: 3 minutes ago" goes stale on an open screen; a re-render now and then keeps it true.
  const [, tick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 30000)
    return () => clearInterval(iv)
  }, [])
  const view = connectionView(sync, { online })
  if (!user || !sync || !view) return null
  // While everything is fine, a change still in its short debounce is not news; once anything
  // is wrong, how much is waiting is exactly what the person needs.
  const owed: { owed: boolean; count?: number | null } =
    sync.status !== 'ok' && typeof unsynced === 'function' ? unsynced() : { owed: false }
  const sub = [
    sync.lastSynced ? `Last synced: ${fmtAgo(sync.lastSynced)}` : 'Not synced with this server yet',
    owed.owed &&
      (owed.count != null && owed.count > 0
        ? `Not on your server yet: ${changeCount(owed.count)}`
        : owed.count == null
          ? 'Some changes on this device have not reached your server.'
          : null),
  ]
    .filter(Boolean)
    .join(' · ')
  const now = async () => {
    if (busy) return
    setBusy(true)
    try {
      await syncNowWithToast()
    } finally {
      setBusy(false)
    }
  }
  return (
    <Section title={'Server & sync'}>
      <Row
        icon="globe"
        iconTint="var(--blue)"
        title={sync.server ? hostOf(sync.server) : 'Server address unknown'}
        subtitle={`Signed in as ${user.name}`}
      />
      <Row icon={view.icon} iconTint={TINT[view.tone]} title={view.line} subtitle={sub} className="sync-status" />
      <Row icon="reset" iconTint="var(--acc)" title={busy ? 'Syncing…' : 'Sync now'} onClick={now} />
      {sync.status === 'auth' && canSignIn() && (
        <Row
          icon={pwOn() ? 'person' : 'fingerprint'}
          iconTint="var(--blue)"
          title={pwOn() ? 'Sign in' : 'Sign in with passkey'}
          subtitle="Your changes are kept here, and merged into your account once you are signed in again."
          accessory="chevron"
          onClick={signInAgain}
        />
      )}
      {/* another account's, kept when this one signed in over a copy that still owed them */}
      <KeptChangesRows />
    </Section>
  )
}

// The changes a forced sign-out kept on this device, waiting for their server and
// account — so a device that went ahead anyway still says what it holds and for whom.
export function KeptChangesRows() {
  const kept = useStore((s) => s.keptChanges)
  const rev = useStore((s) => s.keptRev)
  const user = useStore((s) => s.user)
  const [rows, setRows] = useState<KeptChange[]>([])
  // Asked again when the account changes and whenever the kept changes do — the ones handed
  // back on a sign-in go some moments after it.
  useEffect(() => {
    let gone = false
    if (typeof kept === 'function')
      kept()
        .then((r) => {
          if (!gone) setRows(r || [])
        })
        .catch(() => {})
    return () => {
      gone = true
    }
  }, [kept, user?.id, rev])
  if (DEMO) return null
  // A copy kept for an account that may never come back here (its server lost it, or it was
  // deleted) is saved as a backup file, to import into another profile with "Merge them in".
  const save = async (k: KeptChange) => {
    const state = await useStore.getState().keptState(k.server, k.uid)
    if (!state) return
    const json = JSON.stringify(state, null, 2)
    const name =
      'opengym-kept-' +
      String(k.name || k.uid).replace(/[^\w-]+/g, '_') +
      '-' +
      new Date().toISOString().slice(0, 10) +
      '.json'

    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
    useUI.getState().toast('Backup exported')
  }
  return rows.map((k) => (
    <Row
      key={(k.server || '') + '|' + k.uid}
      icon="history"
      iconTint="var(--orange)"
      title={`Changes kept for ${k.name || k.uid}`}
      subtitle={
        (k.server ? hostOf(k.server) + ' · ' : '') + 'Added back when this device connects as that account again.'
      }
      accessory="chevron"
      onClick={() =>
        menuSheet({
          title: `Changes kept for ${k.name || k.uid}`,
          items: [{ icon: 'download', label: 'Save as a backup file', onClick: () => save(k) }],
        })
      }
    />
  ))
}
