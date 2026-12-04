/** @jsxImportSource @solidjs/web */
// Settings → "Server & sync", for a signed-in browser (migration-plan.md, D1; was ServerSyncSection in
// ServerSync.tsx): which server, which account, how things stand, since when, what is still waiting,
// and "Sync now". The words are connection-core.ts, shared with the banner.
import { createMemo, createSignal, onCleanup, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { fmtAgo, changeCount } from '../../lib/format.ts'
import { Section, Row } from '../ui.solid.ts'
import { createOnline } from '../create-connection.solid.ts'
import { canSignIn, connectionView, hostOf, pwOn, syncNowWithToast, TINT } from '../connection-core.ts'
import { signInAgain } from './server-leave.ts'
import { KeptChangesRows } from './KeptChangesRows.solid.tsx'

export function ServerSyncSection() {
  const user = useStore.select((s) => s.user)
  const sync = useStore.select((s) => s.sync)
  const S = useStore.select((s) => s.S) // the count of waiting changes follows every edit
  const config = useStore.select((s) => s.config) // whether "Sign in" may offer a password
  const online = createOnline()
  const [busy, setBusy] = createSignal(false)
  // "Last synced: 3 minutes ago" goes stale on an open screen; a tick now and then keeps it true.
  const [tick, setTick] = createSignal(0)
  const iv = setInterval(() => setTick((n) => n + 1), 30000)
  onCleanup(() => clearInterval(iv))
  const view = createMemo(() => connectionView(sync(), { online: online() }))
  const sub = createMemo(() => {
    tick()
    S()
    const s = sync()
    if (!s) return ''
    // While everything is fine, a change still in its short debounce is not news; once anything
    // is wrong, how much is waiting is exactly what the person needs.
    const unsynced = useStore.getState().unsyncedChanges
    const owed: { owed: boolean; count?: number | null } =
      s.status !== 'ok' && typeof unsynced === 'function' ? unsynced() : { owed: false }
    return [
      s.lastSynced ? `Last synced: ${fmtAgo(s.lastSynced)}` : 'Not synced with this server yet',
      owed.owed &&
        (owed.count != null && owed.count > 0
          ? `Not on your server yet: ${changeCount(owed.count)}`
          : owed.count == null
            ? 'Some changes on this device have not reached your server.'
            : null),
    ]
      .filter(Boolean)
      .join(' · ')
  })
  const signIn = createMemo(() => {
    config()
    return sync()?.status === 'auth' && canSignIn() ? (pwOn() ? 'password' : 'passkey') : null
  })
  const now = async () => {
    if (busy()) return
    setBusy(true)
    try {
      await syncNowWithToast()
    } finally {
      setBusy(false)
    }
  }
  return (
    <Show when={user() && sync() && view() ? view() : null}>
      {(v) => (
        <Section title={'Server & sync'}>
          <Row
            icon="globe"
            iconTint="var(--blue)"
            title={sync()?.server ? hostOf(sync()?.server ?? '') : 'Server address unknown'}
            subtitle={`Signed in as ${user()?.name}`}
          />
          <Row icon={v().icon} iconTint={TINT[v().tone]} title={v().line} subtitle={sub()} class="sync-status" />
          <Row icon="reset" iconTint="var(--acc)" title={busy() ? 'Syncing…' : 'Sync now'} onClick={now} />
          <Show when={signIn()}>
            {(how) => (
              <Row
                icon={how() === 'password' ? 'person' : 'fingerprint'}
                iconTint="var(--blue)"
                title={how() === 'password' ? 'Sign in' : 'Sign in with passkey'}
                subtitle="Your changes are kept here, and merged into your account once you are signed in again."
                accessory="chevron"
                onClick={signInAgain}
              />
            )}
          </Show>
          {/* another account's, kept when this one signed in over a copy that still owed them */}
          <KeptChangesRows />
        </Section>
      )}
    </Show>
  )
}
