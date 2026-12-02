/** @jsxImportSource @solidjs/web */
// The question a sign-out or Sign out everywhere asks when the server has not got everything yet
// (migration-plan.md, A3; ServerSync.tsx leaveServer opens it): try again, export a backup, or go
// ahead anyway, which keeps the changes on this device until it reaches this server as this account
// again. `media`: photos or videos of custom exercises the server has not confirmed (useStore
// unsyncedChanges). They are owed like any change, so the sheet names them; while there are any,
// its export writes the backup with them (the plain JSON would leave exactly those out).
import { createSignal, Show, untrack } from 'solid-js'
import { useStore, type SignOutResult } from '../store/useStore.ts'
import { changeCount } from '../lib/format.ts'
import { syncMedia } from '../lib/media-sync.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import Button from './Button.solid.tsx'
import {
  attemptLeave,
  canSignIn,
  connectionView,
  LEAVE,
  pwOn,
  toast,
  type LeaveKind,
  type LeaveServerOptions,
} from './connection-core.ts'

export interface OwedSheetProps extends LeaveServerOptions {
  kind: LeaveKind
  count?: number | null
  media?: number
  close: () => void
  /** Signing in again (account/server-leave.ts signInAgain), for a server that refuses this browser. */
  signIn: () => unknown
}

const gap = () => <div style={{ height: '8px' }} />

export default function OwedSheet(props: OwedSheetProps) {
  const sync = useStore.select((s) => s.sync)
  const [count, setCount] = createSignal<number | null | undefined>(untrack(() => props.count))
  const [media, setMedia] = createSignal(untrack(() => props.media ?? 0))
  const [busy, setBusy] = createSignal(false)
  const [tried, setTried] = createSignal(false)
  const view = () => connectionView(sync())
  // Refused because the server no longer takes this session: trying again cannot work, and
  // signing in again brings the changes to the server.
  const refused = () => sync()?.status === 'auth'
  const finish = (r: SignOutResult) => {
    props.close()
    props.done(r)
  }
  const retry = async () => {
    setBusy(true)
    await useStore.getState().syncNow()
    // Past the refusals too, as the Settings row does: a proxy's limit or the server's caps may
    // have been fixed since, and a file refused for good would otherwise hold this sheet open on
    // every try.
    await syncMedia({ force: true, retryRejected: true })
    const r = await attemptLeave(props.kind)
    setBusy(false)
    if (!r) return
    if (!r.owed || r.stashed) return finish(r)
    setCount(r.count)
    setMedia(r.media || 0)
    setTried(true)
  }
  const anyway = async () => {
    setBusy(true)
    const r = await attemptLeave(props.kind, { force: true })
    setBusy(false)
    if (!r) return
    if (r.owed && !r.stashed) {
      toast('Couldn’t keep a copy of the changes on this device. Nothing was removed.')
      return
    }
    finish(r)
  }
  const n = () => count()
  return (
    <div style={{ 'text-align': 'center', padding: '4px 0' }}>
      <h3 style={{ 'margin-bottom': '8px' }}>Not everything is on your server yet</h3>
      <Show when={n() !== 0 || !media()}>
        <div style={{ 'margin-bottom': '6px', 'font-weight': 600 }}>
          {(n() ?? 0) > 0
            ? `Not on your server yet: ${changeCount(n() ?? 0)}`
            : 'Some changes on this device have not reached your server.'}
        </div>
      </Show>
      <Show when={media() > 0}>
        <div style={{ 'margin-bottom': '6px', 'font-weight': 600 }}>
          {media() === 1
            ? `${media()} photo or video has not reached your server yet.`
            : `${media()} photos or videos have not reached your server yet.`}
        </div>
      </Show>
      <Show when={(tried() || refused()) && view()}>
        {(v) => (
          <div class="small" style={{ color: 'var(--red)', 'margin-bottom': '6px' }}>
            {v().line}
          </div>
        )}
      </Show>
      {/* It names the button below it: Try again, or Sign in where the server refuses. */}
      <div class="muted small" style={{ 'margin-bottom': '18px', 'line-height': 1.5 }}>
        {refused()
          ? 'Sign in again, or export a backup first. Going ahead anyway keeps a copy of these changes on this device until it connects to this server as this account again. Then they’re added back.'
          : 'Try again, or export a backup first. Going ahead anyway keeps a copy of these changes on this device until it connects to this server as this account again. Then they’re added back.'}
      </div>
      <Show when={refused() && canSignIn()}>
        <button
          class="btn primary"
          disabled={busy()}
          onClick={() => {
            props.close()
            void props.signIn()
          }}
        >
          {pwOn() ? 'Sign in' : 'Sign in with passkey'}
        </button>
        {gap()}
      </Show>
      <Show when={!refused()}>
        <button class="btn primary" disabled={busy()} onClick={() => void retry()}>
          {busy() ? 'Syncing…' : 'Try again'}
        </button>
        {gap()}
      </Show>
      <Show
        when={media() > 0 && props.exportBackupZip}
        fallback={
          <Button icon="share" disabled={busy()} onClick={() => props.exportBackup()}>
            Export backup (JSON)
          </Button>
        }
      >
        <Button icon="share" disabled={busy()} onClick={() => props.exportBackupZip?.()}>
          {'Export with photos & videos (.zip)'}
        </Button>
      </Show>
      {gap()}
      <button class="btn danger" disabled={busy()} onClick={() => void anyway()}>
        {LEAVE[props.kind].anyway()}
      </button>
      {gap()}
      <Button variant="ghost" class="dim" disabled={busy()} onClick={() => props.close()}>
        Cancel
      </Button>
    </div>
  )
}

/** Opens the sheet over the page, held until it is answered. */
export function openOwedSheet(props: Omit<OwedSheetProps, 'close'>) {
  return openSolidSheet((close) => <OwedSheet {...props} close={close} />, { kind: 'center', locked: true })
}
