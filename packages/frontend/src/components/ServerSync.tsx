// The connection to the server, as React screens still show it and act on it (migration-plan.md,
// A3): the "Server & sync" block in Settings, signing in again, and the question a sign-out or a
// disconnect asks when the server has not got everything yet (OwedSheet.solid.tsx). The words are
// in connection-core.ts, shared with the Solid indicator (SyncBanner.solid.tsx).
import { useEffect, useState } from 'react'
import { useStore, type KeptChange } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtAgo, changeCount } from '../lib/format.ts'
import { passkeyLogin, passkeyError, webauthnOK } from '../lib/api.ts'
import { errorInfo } from '../lib/error-info.ts'
import { DEMO } from '../lib/demo.ts'
import { askAddDeviceData, menuSheet } from '../sheets.tsx'
import { openPasswordSignIn } from './PasswordAuth.tsx'
import { Section, Row } from './ui.tsx'
import { useOnline } from './use-connection.ts'
import {
  attemptLeave,
  canSignIn,
  connectionView,
  hostOf,
  pwOn,
  syncNowWithToast,
  TINT,
  toast,
  type LeaveKind,
  type LeaveServerOptions,
} from './connection-core.ts'

export type { LeaveKind, LeaveServerOptions } from './connection-core.ts'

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
   Sign out and Sign out everywhere never wipe changes the server has not received (useStore.ts).
   When some are owed, the store refuses and says how many; OwedSheet asks what to do: try again,
   export a backup, or go ahead anyway, which keeps the changes on the device until it reaches this
   server as this account again. `done(result)` runs once the device has actually left. */
export async function leaveServer(kind: LeaveKind, { exportBackup, exportBackupZip, done }: LeaveServerOptions) {
  const r = await attemptLeave(kind)
  if (!r) return
  if (r.owed && !r.stashed) {
    // Loaded when asked: the sheet and its Solid controls are not in the first load.
    const { openOwedSheet } = await import('./OwedSheet.solid.tsx')
    openOwedSheet({
      kind,
      count: r.count,
      media: r.media || 0,
      exportBackup,
      exportBackupZip,
      done,
      signIn: signInAgain,
    })
    return
  }
  done(r)
}

/* ---------------------------------------------------------------- Settings ------------------- */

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
