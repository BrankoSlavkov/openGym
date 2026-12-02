/** @jsxImportSource @solidjs/web */
// Settings → Account → "Delete my account" (migration-plan.md, D1; was DeleteAccount.tsx). The server
// removes the profile and everything in it (POST /api/account/delete, the same clean-up as the admin's
// delete); the store then leaves this device where a sign-out does (useStore deleteAccount). Two
// steps: the sheet offers the backup export first (the very one Data & backup has) and asks for the
// account's name typed back; then the owner's proof, the same step the other changes to a way in ask
// (ProveOwner): a passkey, or the current password where it counts. The proof carries the delete.
// Shown only while signed in: a guest has no account, and "Reset everything" is how it wipes its
// data. The sheet belongs to the account that opened it: nothing is deleted once another one is here.
import { createSignal, onSettled, Show } from 'solid-js'
import type { PasskeyList } from '../../generated/models/index.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { readPasskeys, type AccountScope, type OwnerProofBody } from '../../data/account-auth.solid.ts'
import { openAccountSheet } from '../account-sheet.solid.tsx'
import Button from '../Button.solid.tsx'
import { Row } from '../ui.solid.ts'
import { ProveOwner } from '../password/ProveOwner.solid.tsx'
import { errStyle } from '../password/password-fields.ts'
import { deleteAccountError } from './delete-account-core.ts'
import { DeleteNameStep } from './DeleteNameStep.solid.tsx'

/** The row's props: the backup exports Data & backup offers, and what runs once the account is gone. */
export interface DeleteAccountRowProps {
  scope: AccountScope
  exportBackup: () => unknown
  exportBackupZip?: () => unknown
  hasMedia?: boolean
  done?: () => void
}

export function DeleteAccountSheet(props: DeleteAccountRowProps & { close: () => void }) {
  const name = useStore.select((s) => s.user?.name || '')
  const [typed, setTyped] = createSignal('')
  const [step, setStep] = createSignal<'name' | 'confirm'>('name')
  const [proofs, setProofs] = createSignal<PasskeyList | null>(null) // GET /api/account/passkeys: what can prove it is them
  const [err, setErr] = createSignal<string | null>(null)
  let input: HTMLInputElement | undefined
  onSettled(() => {
    const t = setTimeout(() => input?.focus(), 250)
    return () => clearTimeout(t)
  })
  // Read as the sheet opens, so the proof step is ready by the time the name is typed.
  onSettled(() => {
    readPasskeys(props.scope)
      .then((r) => setProofs(r))
      .catch((e) => {
        if (!props.scope.aborted) setErr(deleteAccountError(e))
      })
  })
  const remove = async (proof: OwnerProofBody) => {
    // Sent only for the account the sheet was opened for. Not called off once sent: the delete is final.
    if (props.scope.aborted) throw props.scope.reason
    await useStore.getState().deleteAccount(typed().trim(), proof)
    props.close()
    useUI.getState().toast('Your account is gone. Thanks for every rep.')
    props.done?.()
  }
  // The server already knows the delete would be refused (the only admin, with others on the
  // server): said up front, so nobody types their name and answers a passkey prompt for nothing.
  const blocked = () =>
    proofs()?.deleteBlocked === 'last-admin' ? deleteAccountError({ data: { code: 'last-admin' } }) : null
  return (
    <>
      <h3>Delete your account?</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px', 'line-height': '1.5' }}>
        Your profile, workouts, body weight, photos and videos are deleted from this server for good. There is no undo,
        and not even your admin can bring them back.
      </div>
      <Show
        when={step() === 'confirm'}
        fallback={
          <DeleteNameStep
            name={name()}
            typed={typed()}
            setTyped={setTyped}
            blocked={blocked()}
            exportBackup={props.exportBackup}
            exportBackupZip={props.hasMedia ? props.exportBackupZip : undefined}
            next={() => setStep('confirm')}
            close={props.close}
            inputRef={(el) => (input = el)}
          />
        }
      >
        <div class="dim small" style={{ 'margin-bottom': '14px' }}>
          First confirm that it is you.
        </div>
        <Show
          when={proofs()}
          fallback={
            <Show when={err()} fallback={<div class="dim small">Loading…</div>}>
              {(m) => (
                <div class="small" role="alert" style={errStyle}>
                  {m()}
                </div>
              )}
            </Show>
          }
        >
          {(p) => (
            <ProveOwner
              scope={props.scope}
              passkey={(p().passkeys?.length || 0) > 0}
              password={!!p().password}
              explain={deleteAccountError}
              danger
              submitText="Delete forever"
              onProof={remove}
            />
          )}
        </Show>
        <div style={{ height: '8px' }} />
        <Button type="button" variant="ghost" class="dim" onClick={() => setStep('name')}>
          Back
        </Button>
      </Show>
    </>
  )
}

// The row on the Account page. `done` runs once the account is gone (Settings goes home).
export function DeleteAccountRow(props: DeleteAccountRowProps) {
  const open = () => openAccountSheet((close) => <DeleteAccountSheet {...props} close={close} />)
  return (
    <Row
      icon="trash"
      iconTint="var(--red)"
      title="Delete my account"
      subtitle="Removes your profile and everything in it from this server."
      danger
      onClick={open}
    />
  )
}
