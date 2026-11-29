/** @jsxImportSource @solidjs/web */
import { createMemo, Show } from 'solid-js'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import {
  deleteAdminUser,
  disableAdminUser,
  setAdminRole,
  transferAdminOwner,
  resetAdminPassword,
  createAdminRecoveryCode,
} from '../../data/admin.solid.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import ResetCodeSheet from './ResetCodeSheet.solid.tsx'
import RecoveryCodeSheet from './RecoveryCodeSheet.solid.tsx'
import type { Close, UserDetailAnswer } from './types.ts'

/** The account UserDetail shows: its admin, disable, delete, password and recovery actions. */
interface UserActionsProps {
  id: string
  isCurrent: () => boolean
  u: NonNullable<UserDetailAnswer['user']>
  view: boolean
  viewerOwner: boolean
  onChanged: () => void
  close: Close
  exportUser: () => void
}
export default function UserActions(props: UserActionsProps) {
  const me = useStore.select((s) => s.user)
  const toast = useUI.getState().toast

  const doDelete = () => {
    if (!props.isCurrent()) return
    deleteAdminUser({ id: props.id })
      .then(() => {
        toast('Account deleted')
        props.onChanged()
        props.close()
      })
      .catch((e) => toast(e.message))
  }
  const setDisabled = (disabled: boolean) => {
    if (!props.isCurrent()) return
    disableAdminUser({ id: props.id, disabled })
      .then(() => {
        toast(disabled ? 'User disabled' : 'User enabled')
        props.onChanged()
        props.close()
      })
      .catch((e) => toast(e.message))
  }
  // One owner, any number of admins: only the owner appoints, removes or hands the role on.
  const setRole = (admin: boolean) =>
    props.isCurrent() &&
    setAdminRole({ id: props.id, admin })
      .then(() => {
        toast(admin ? props.u.name + ' is an admin now' : props.u.name + ' is no longer an admin')
        props.onChanged()
        props.close()
      })
      .catch((e) => toast(e.message))
  const makeOwner = () =>
    confirmSheet({
      title: 'Make ' + props.u.name + ' the owner?',
      message:
        'They get everything you can do here, including removing admins and clearing the activity log. You stay an admin, but only they can change that.',
      confirmText: 'Hand it over',
      danger: true,
      onConfirm: () =>
        props.isCurrent() &&
        transferAdminOwner({ id: props.id })
          .then(() => {
            toast(props.u.name + ' owns this instance now')
            props.onChanged()
            props.close()
          })
          .catch((e) => toast(e.message)),
    })
  // Password sign-in (#118): the server only sends `password` when the instance offers it. The
  // code comes back once, is shown once, and is never stored anywhere but as a hash.
  // Both codes below take effect on the server at once, so the code is always shown, even when this
  // person's sheet was closed meanwhile: it names them itself. `isCurrent` only guards the sending;
  // after an account change the request itself rejects (data/admin.solid.ts adminPost).
  const pwInstance = createMemo(() => typeof props.u.password === 'boolean')
  const resetPassword = () => {
    const email = props.u.email
    return confirmSheet({
      title: 'Reset ' + props.u.name + '’s password?',
      message:
        'You get a one-time code to hand them. Their current password stops working now and they are signed out everywhere; their passkeys keep working. They set a new password with the code under “Sign in with password”. It is shown once and is valid for 24 hours.',
      confirmText: 'Create reset code',
      danger: true,
      onConfirm: () =>
        props.isCurrent() &&
        resetAdminPassword({ id: props.id })
          .then((r) => {
            props.onChanged()
            props.close()
            openSolidSheet(
              (done) => (
                <ResetCodeSheet
                  name={r.name ?? ''}
                  email={email}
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
  }
  // A recovery code (#584): any admin for a profile that is not an admin, the owner for an admin;
  // the owner's own comes from the server command (recover.js). Not for oneself.
  const canRecover = createMemo(
    () => !props.u.owner && !props.u.disabled && props.id !== me()?.id && (!props.u.admin || props.viewerOwner),
  )
  const makeRecovery = () =>
    confirmSheet({
      title: 'Recovery code for ' + props.u.name + '?',
      message:
        'For someone who lost every way in: their devices and passkey are gone, and they have no password. You get a one-time code to hand them; the device they enter it on gets a new passkey. They are signed out everywhere now. Their passkeys and password stay. It is shown once and is valid for 24 hours.',
      confirmText: 'Create recovery code',
      danger: true,
      onConfirm: () =>
        props.isCurrent() &&
        createAdminRecoveryCode({ id: props.id })
          .then((r) => {
            props.onChanged()
            props.close()
            openSolidSheet(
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
      <Show when={props.viewerOwner && !props.u.owner && !props.u.disabled}>
        <>
          <button
            class="btn"
            style={{ margin: '12px 0 4px' }}
            onClick={() =>
              props.u.admin
                ? confirmSheet({
                    title: 'Remove ' + props.u.name + ' as admin?',
                    message: 'They keep their account and data, but lose this page.',
                    confirmText: 'Remove admin',
                    danger: true,
                    onConfirm: () => setRole(false),
                  })
                : confirmSheet({
                    title: 'Make ' + props.u.name + ' an admin?',
                    message:
                      'They can see everyone on this instance, disable accounts, hand out invites and set up the Coach. Only you can add or remove admins.',
                    confirmText: 'Make admin',
                    onConfirm: () => setRole(true),
                  })
            }
          >
            {props.u.admin ? 'Remove admin' : 'Make admin'}
          </button>
          <div {...sx(null, adm.hint)}>
            {props.u.admin
              ? 'Admins run the instance with you. Remove the role to delete or disable their account.'
              : 'Admins help run the instance. You stay the owner.'}
          </div>
          <Show when={props.u.admin}>
            <>
              <button class="btn" style={{ margin: '14px 0 4px' }} onClick={makeOwner}>
                Make owner
              </button>
              <div {...sx(null, adm.hint)}>There is one owner. Handing it over makes you a regular admin.</div>
            </>
          </Show>
        </>
      </Show>
      <Show when={!props.u.admin}>
        <>
          <button
            class={'btn ' + (props.u.disabled ? 'primary' : 'danger')}
            style={{ margin: '12px 0 4px' }}
            onClick={() =>
              props.u.disabled
                ? setDisabled(false)
                : confirmSheet({
                    title: 'Disable ' + props.u.name + '?',
                    message:
                      'They are signed out everywhere and can no longer sync or log in until re-enabled. Their data stays.',
                    confirmText: 'Disable',
                    danger: true,
                    onConfirm: () => setDisabled(true),
                  })
            }
          >
            {props.u.disabled ? 'Enable account' : 'Disable account'}
          </button>
          <div {...sx(null, adm.hint)}>
            {props.u.disabled
              ? 'Enabling lets them sign in and sync again.'
              : 'Disabling signs them out everywhere and blocks sign-in. Nothing is deleted.'}
          </div>
          {/* The one destructive action in the app (issue #107), so it asks twice and offers the
          export first — that history is theirs. The second step names the account again, because
          the first sheet can be dismissed by anyone who was not reading. */}
          <button
            class="btn danger"
            style={{ margin: '14px 0 4px' }}
            onClick={() =>
              confirmSheet({
                title: 'Delete ' + props.u.name + '?',
                message:
                  'Everything goes: their workouts, weigh-ins, routines, passkeys, notifications and sharing. This cannot be undone, and the invite code they joined with stays used. ' +
                  (props.view
                    ? 'Download their data first if they might want it.'
                    : 'If they might want their history, ask them to export a backup first.'),
                confirmText: 'Continue',
                danger: true,
                onConfirm: () =>
                  confirmSheet({
                    title: 'Delete ' + props.u.name + ' for good?',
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
          <Show when={props.view}>
            <button class="btn" style={{ 'margin-bottom': '4px' }} onClick={props.exportUser}>
              Download their data
            </button>
          </Show>
          <div {...sx(null, adm.hint)}>
            Deleting removes the account and every trace of its training history from this server.
          </div>
          <Show when={pwInstance()}>
            <>
              <button class="btn" style={{ margin: '14px 0 4px' }} onClick={resetPassword}>
                Reset password
              </button>
              <div {...sx(null, adm.hint)}>
                {props.u.password
                  ? 'For a forgotten password: a one-time code lets them choose a new one. Their current password stops working at once.'
                  : 'No password yet. A one-time code lets them set one. That’s the way back in after losing their only passkey.'}
              </div>
            </>
          </Show>
        </>
      </Show>
      <Show when={canRecover()}>
        <>
          <button class="btn" style={{ margin: '14px 0 4px' }} onClick={makeRecovery}>
            Recovery code
          </button>
          <div {...sx(null, adm.hint)}>
            Lost every device and passkey? A one-time code gives a new device a passkey for this profile. Works with or
            without password sign-in.
          </div>
        </>
      </Show>
      <Show when={props.u.owner && props.id !== me()?.id}>
        <div {...sx(null, adm.hint)} style={{ 'margin-top': '14px' }}>
          A locked-out owner gets a recovery code from the server itself:{' '}
          <code {...sx(null, adm.code)}>docker compose exec api node recover.js "{props.u.name}"</code>
        </div>
      </Show>
      <Show when={!props.view}>
        <div {...sx(null, adm.hint)} style={{ 'margin-top': '14px' }}>
          Their training data is theirs: it is readable on disk, not in the app. For support, the numbers above are
          usually enough. People export their own backup in Settings, Data &amp; backup.
        </div>
      </Show>
    </>
  )
}
