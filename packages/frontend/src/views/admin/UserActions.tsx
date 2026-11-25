import type { AdminPasswordReset200, AdminRecoveryCode200 } from '../../generated/models/index.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { api } from '../../lib/api.ts'
import { confirmSheet } from '../../sheets.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import ResetCodeSheet from './ResetCodeSheet.tsx'
import RecoveryCodeSheet from './RecoveryCodeSheet.tsx'
import type { Close, UserDetailAnswer } from './types.ts'

/** The account UserDetail shows: its admin, disable, delete, password and recovery actions. */
interface UserActionsProps {
  u: NonNullable<UserDetailAnswer['user']>
  view: boolean
  viewerOwner: boolean
  onChanged: () => void
  close: Close
  exportUser: () => void
}
export default function UserActions({ u, view, viewerOwner, onChanged, close, exportUser }: UserActionsProps) {
  const me = useStore((s) => s.user)
  const toast = useUI((s) => s.toast)
  const openSheet = useUI((s) => s.openSheet)
  const doDelete = () => {
    api('/api/admin/user/delete', { method: 'POST', body: JSON.stringify({ id: u.id }) })
      .then(() => {
        toast('Account deleted')
        onChanged()
        close()
      })
      .catch((e) => toast(e.message))
  }
  const setDisabled = (disabled: boolean) => {
    api('/api/admin/user/disable', { method: 'POST', body: JSON.stringify({ id: u.id, disabled }) })
      .then(() => {
        toast(disabled ? 'User disabled' : 'User enabled')
        onChanged()
        close()
      })
      .catch((e) => toast(e.message))
  }
  // One owner, any number of admins: only the owner appoints, removes or hands the role on.
  const setRole = (admin: boolean) =>
    api('/api/admin/user/role', { method: 'POST', body: JSON.stringify({ id: u.id, admin }) })
      .then(() => {
        toast(admin ? u.name + ' is an admin now' : u.name + ' is no longer an admin')
        onChanged()
        close()
      })
      .catch((e) => toast(e.message))
  const makeOwner = () =>
    confirmSheet({
      title: 'Make ' + u.name + ' the owner?',
      message:
        'They get everything you can do here, including removing admins and clearing the activity log. You stay an admin, but only they can change that.',
      confirmText: 'Hand it over',
      danger: true,
      onConfirm: () =>
        api('/api/admin/owner', { method: 'POST', body: JSON.stringify({ id: u.id }) })
          .then(() => {
            toast(u.name + ' owns this instance now')
            onChanged()
            close()
          })
          .catch((e) => toast(e.message)),
    })
  // Password sign-in (#118): the server only sends `password` when the instance offers it. The
  // code comes back once, is shown once, and is never stored anywhere but as a hash.
  const pwInstance = typeof u.password === 'boolean'
  const resetPassword = () =>
    confirmSheet({
      title: 'Reset ' + u.name + '’s password?',
      message:
        'You get a one-time code to hand them. Their current password stops working now and they are signed out everywhere; their passkeys keep working. They set a new password with the code under “Sign in with password”. It is shown once and is valid for 24 hours.',
      confirmText: 'Create reset code',
      danger: true,
      onConfirm: () =>
        api<AdminPasswordReset200>('/api/admin/user/password-reset', {
          method: 'POST',
          body: JSON.stringify({ id: u.id }),
        })
          .then((r) => {
            onChanged()
            close()
            openSheet(
              (done) => (
                <ResetCodeSheet
                  name={r.name ?? ''}
                  email={u.email}
                  code={r.code ?? ''}
                  expires={r.expires ?? 0}
                  close={done}
                />
              ),
              { locked: true },
            )
          })
          .catch((e) => toast(e.message)),
    })
  // A recovery code (#584): any admin for a profile that is not an admin, the owner for an admin;
  // the owner's own comes from the server command (recover.js). Not for oneself.
  const canRecover = !u.owner && !u.disabled && u.id !== me?.id && (!u.admin || viewerOwner)
  const makeRecovery = () =>
    confirmSheet({
      title: 'Recovery code for ' + u.name + '?',
      message:
        'For someone who lost every way in: their devices and passkey are gone, and they have no password. You get a one-time code to hand them; the device they enter it on gets a new passkey. They are signed out everywhere now. Their passkeys and password stay. It is shown once and is valid for 24 hours.',
      confirmText: 'Create recovery code',
      danger: true,
      onConfirm: () =>
        api<AdminRecoveryCode200>('/api/admin/user/recovery', { method: 'POST', body: JSON.stringify({ id: u.id }) })
          .then((r) => {
            onChanged()
            close()
            openSheet(
              (done) => (
                <RecoveryCodeSheet name={r.name ?? ''} code={r.code ?? ''} expires={r.expires ?? 0} close={done} />
              ),
              { locked: true },
            )
          })
          .catch((e) => toast(e.message)),
    })
  return (
    <>
      {viewerOwner && !u.owner && !u.disabled && (
        <>
          <button
            className="btn"
            style={{ margin: '12px 0 4px' }}
            onClick={() =>
              u.admin
                ? confirmSheet({
                    title: 'Remove ' + u.name + ' as admin?',
                    message: 'They keep their account and data, but lose this page.',
                    confirmText: 'Remove admin',
                    danger: true,
                    onConfirm: () => setRole(false),
                  })
                : confirmSheet({
                    title: 'Make ' + u.name + ' an admin?',
                    message:
                      'They can see everyone on this instance, disable accounts, hand out invites and set up the Coach. Only you can add or remove admins.',
                    confirmText: 'Make admin',
                    onConfirm: () => setRole(true),
                  })
            }
          >
            {u.admin ? 'Remove admin' : 'Make admin'}
          </button>
          <div {...sx(null, adm.hint)}>
            {u.admin
              ? 'Admins run the instance with you. Remove the role to delete or disable their account.'
              : 'Admins help run the instance. You stay the owner.'}
          </div>
          {u.admin && (
            <>
              <button className="btn" style={{ margin: '14px 0 4px' }} onClick={makeOwner}>
                Make owner
              </button>
              <div {...sx(null, adm.hint)}>There is one owner. Handing it over makes you a regular admin.</div>
            </>
          )}
        </>
      )}
      {!u.admin && (
        <>
          <button
            className={'btn ' + (u.disabled ? 'primary' : 'danger')}
            style={{ margin: '12px 0 4px' }}
            onClick={() =>
              u.disabled
                ? setDisabled(false)
                : confirmSheet({
                    title: 'Disable ' + u.name + '?',
                    message:
                      'They are signed out everywhere and can no longer sync or log in until re-enabled. Their data stays.',
                    confirmText: 'Disable',
                    danger: true,
                    onConfirm: () => setDisabled(true),
                  })
            }
          >
            {u.disabled ? 'Enable account' : 'Disable account'}
          </button>
          <div {...sx(null, adm.hint)}>
            {u.disabled
              ? 'Enabling lets them sign in and sync again.'
              : 'Disabling signs them out everywhere and blocks sign-in. Nothing is deleted.'}
          </div>
          {/* The one destructive action in the app (issue #107), so it asks twice and offers the
          export first — that history is theirs. The second step names the account again, because
          the first sheet can be dismissed by anyone who was not reading. */}
          <button
            className="btn danger"
            style={{ margin: '14px 0 4px' }}
            onClick={() =>
              confirmSheet({
                title: 'Delete ' + u.name + '?',
                message:
                  'Everything goes: their workouts, weigh-ins, routines, passkeys, notifications and sharing. This cannot be undone, and the invite code they joined with stays used. ' +
                  (view
                    ? 'Download their data first if they might want it.'
                    : 'If they might want their history, ask them to export a backup first.'),
                confirmText: 'Continue',
                danger: true,
                onConfirm: () =>
                  confirmSheet({
                    title: 'Delete ' + u.name + ' for good?',
                    message: 'Last chance. There’s no undo and no backup of this on the server.',
                    confirmText: 'Delete account',
                    danger: true,
                    onConfirm: doDelete,
                  }),
              })
            }
          >
            Delete account
          </button>
          {view && (
            <button className="btn" style={{ marginBottom: 4 }} onClick={exportUser}>
              Download their data
            </button>
          )}
          <div {...sx(null, adm.hint)}>
            Deleting removes the account and every trace of its training history from this server.
          </div>
          {pwInstance && (
            <>
              <button className="btn" style={{ margin: '14px 0 4px' }} onClick={resetPassword}>
                Reset password
              </button>
              <div {...sx(null, adm.hint)}>
                {u.password
                  ? 'For a forgotten password: a one-time code lets them choose a new one. Their current password stops working at once.'
                  : 'No password yet. A one-time code lets them set one. That’s the way back in after losing their only passkey.'}
              </div>
            </>
          )}
        </>
      )}
      {canRecover && (
        <>
          <button className="btn" style={{ margin: '14px 0 4px' }} onClick={makeRecovery}>
            Recovery code
          </button>
          <div {...sx(null, adm.hint)}>
            Lost every device and passkey? A one-time code gives a new device a passkey for this profile. Works with or
            without password sign-in.
          </div>
        </>
      )}
      {u.owner && u.id !== me?.id && (
        <div {...sx(null, adm.hint)} style={{ marginTop: 14 }}>
          A locked-out owner gets a recovery code from the server itself:{' '}
          <code {...sx(null, adm.code)}>docker compose exec api node recover.js "{u.name}"</code>
        </div>
      )}
      {!view && (
        <div {...sx(null, adm.hint)} style={{ marginTop: 14 }}>
          Their training data is theirs: it is readable on disk, not in the app. For support, the numbers above are
          usually enough. People export their own backup in Settings, Data &amp; backup.
        </div>
      )}
    </>
  )
}
