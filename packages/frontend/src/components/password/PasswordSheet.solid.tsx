/** @jsxImportSource @solidjs/web */
// Settings → Account → Password: set, change or remove it (migration-plan.md, D1; was PasswordSheet in
// PasswordAuth.tsx). A first password is confirmed with a passkey; a change with the current
// password, or the passkey when it was forgotten. Saving signs every other device out.
import { createSignal, Show } from 'solid-js'
import { webauthnOK, passkeyAssertion } from '../../lib/api.ts'
import { removePassword, savePassword, type OwnerProofBody } from '../../data/account-auth.solid.ts'
import { openAccountSheet } from '../account-sheet.solid.tsx'
import Button from '../Button.solid.tsx'
import { ProveOwner } from './ProveOwner.solid.tsx'
import { MIN_PASSWORD, dismissed, length, passwordError, toast } from './password-core.ts'
import { errStyle } from './password-fields.ts'
import type { AccountStatusSheetProps } from './PasswordRow.solid.tsx'

export function PasswordSheet(props: AccountStatusSheetProps) {
  const [current, setCurrent] = createSignal('')
  const [next, setNext] = createSignal('')
  const [again, setAgain] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  const [err, setErr] = createSignal<string | null>(null)
  const passkeys = () => (props.status.passkeys ?? 0) > 0
  const save = async (withPasskey: boolean) => {
    if (busy()) return
    const bad =
      !withPasskey && !current()
        ? 'Enter your password.'
        : length(next()) < MIN_PASSWORD
          ? `Use at least ${MIN_PASSWORD} characters.`
          : next() !== again()
            ? 'The two passwords are not the same.'
            : null
    if (bad) {
      setErr(bad)
      return
    }
    setBusy(true)
    setErr(null)
    try {
      const proof: OwnerProofBody = withPasskey ? await passkeyAssertion() : { current: current() }
      await savePassword(props.scope, next(), proof)
      props.close()
      props.done()
      toast('Password saved. You’re now signed out everywhere else.')
    } catch (e) {
      if (!dismissed(e)) setErr(passwordError(e))
    } finally {
      setBusy(false)
    }
  }
  const remove = () => {
    const scope = props.scope
    const status = props.status
    openAccountSheet((c) => (
      <RemovePasswordSheet
        scope={scope}
        status={status}
        close={c}
        done={() => {
          props.close()
          props.done()
        }}
      />
    ))
  }
  return (
    <>
      <h3>{props.status.set ? 'Change password' : 'Set a password'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        {`Sign in as “${props.status.name}” with it on devices where passkeys do not work. Saving signs you out everywhere else.`}
      </div>
      <form
        onSubmit={(ev) => {
          ev.preventDefault()
          void save(!props.status.set)
        }}
        novalidate
      >
        {/* Tells a password manager which account the new password belongs to. */}
        <input type="text" name="username" autocomplete="username" value={props.status.name} readonly hidden />
        <Show when={props.status.set}>
          <input
            class="input"
            type="password"
            name="current-password"
            autocomplete="current-password"
            placeholder="Current password"
            value={current()}
            onInput={(e) => setCurrent(e.currentTarget.value)}
          />
          <div style={{ height: '10px' }} />
        </Show>
        <input
          class="input"
          type="password"
          name="new-password"
          autocomplete="new-password"
          placeholder="New password"
          value={next()}
          onInput={(e) => setNext(e.currentTarget.value)}
        />
        <div style={{ height: '10px' }} />
        <input
          class="input"
          type="password"
          name="new-password-again"
          autocomplete="new-password"
          placeholder="Repeat the password"
          value={again()}
          onInput={(e) => setAgain(e.currentTarget.value)}
        />
        <div class="dim small" style={{ 'margin-top': '6px' }}>
          {`At least ${MIN_PASSWORD} characters. A few unrelated words make a good one.`}
        </div>
        <Show when={err()}>
          {(m) => (
            <div class="small" role="alert" style={errStyle}>
              {m()}
            </div>
          )}
        </Show>
        <div style={{ height: '12px' }} />
        <Button type="submit" variant="primary" disabled={busy()}>
          {props.status.set ? 'Save' : 'Confirm with passkey & save'}
        </Button>
      </form>
      <Show when={props.status.set && passkeys() && webauthnOK()}>
        <div style={{ height: '8px' }} />
        <Button type="button" variant="ghost" class="dim" disabled={busy()} onClick={() => save(true)}>
          Forgot it? Confirm with your passkey instead
        </Button>
      </Show>
      <Show when={props.status.set && passkeys()}>
        <div style={{ height: '8px' }} />
        <button type="button" class="btn danger" disabled={busy()} onClick={remove}>
          Remove password
        </button>
      </Show>
    </>
  )
}

/* Removing the password asks for the proof setting one does (proveOwner in api/server.js): a copied
   session must not take away the owner's way in where passkeys do not work. The proof is the
   confirmation, so it is asked on the sheet that says what removing means — the password itself, or
   a passkey of this profile. Only offered while a passkey remains (the last way in stays), and the
   password counts here: this row exists only while the instance takes them. */
function RemovePasswordSheet(props: AccountStatusSheetProps) {
  const remove = async (proof: OwnerProofBody) => {
    await removePassword(props.scope, proof)
    props.close()
    props.done()
    toast('Password removed')
  }
  return (
    <>
      <h3>Remove your password?</h3>
      <div class="muted small" style={{ 'margin-bottom': '6px' }}>
        Only your passkeys sign in to this profile afterwards.
      </div>
      <div class="dim small" style={{ 'margin-bottom': '14px' }}>
        First confirm that it is you.
      </div>
      <ProveOwner
        scope={props.scope}
        passkey={(props.status.passkeys ?? 0) > 0}
        password
        danger
        submitText="Remove"
        onProof={remove}
      />
      <div style={{ height: '8px' }} />
      <Button type="button" variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}
