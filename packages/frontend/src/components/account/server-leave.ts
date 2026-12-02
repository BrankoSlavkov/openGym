// Leaving the server and signing in again, framework-free (migration-plan.md, D1; was in ServerSync.tsx).
// The shell's banner, the "owed changes" sheet and Settings → Account call these. The words are in
// connection-core.ts.
import { webauthnOK } from '../../lib/api.ts'
import { openPasswordSignIn } from '../password/password-sheets-lazy.ts'
import { passkeySignIn } from '../../views/login/login-actions.ts'
import { attemptLeave, pwOn, type LeaveKind, type LeaveServerOptions } from '../connection-core.ts'

export type { LeaveKind, LeaveServerOptions } from '../connection-core.ts'

// A passkey sign-in: the same account merges what this browser kept (adoptProfile). The sign-in
// screen's own, shared.
export { passkeySignIn }

// A browser whose session ended, or a guest. On an instance with passwords the sign-in sheet comes
// first, with the passkey one tap away on it: which of the two this account has is not something
// this browser can know.
export function signInAgain() {
  if (pwOn()) {
    openPasswordSignIn(webauthnOK() ? passkeySignIn : undefined)
    return
  }
  return passkeySignIn()
}

/* Sign out and Sign out everywhere never wipe changes the server has not received (useStore.ts).
   When some are owed, the store refuses and says how many; OwedSheet asks what to do: try again,
   export a backup, or go ahead anyway, which keeps the changes on the device until it reaches this
   server as this account again. `done(result)` runs once the device has actually left. */
export async function leaveServer(kind: LeaveKind, { exportBackup, exportBackupZip, done }: LeaveServerOptions) {
  const r = await attemptLeave(kind)
  if (!r) return
  if (r.owed && !r.stashed) {
    // Loaded when asked: the sheet and its Solid controls are not in the first load.
    const { openOwedSheet } = await import('../OwedSheet.solid.tsx')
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
