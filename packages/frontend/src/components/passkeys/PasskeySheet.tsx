/** @jsxImportSource @solidjs/web */
// One passkey: its name, and removing it (migration-plan.md, D1; was PasskeySheet and
// RemovePasskeySheet in Passkeys.tsx).
import { createSignal, Show, untrack } from 'solid-js'
import type { PasskeyList, PasskeyListPasskeysItem } from '../../generated/models/index.ts'
import { removePasskey, renamePasskey, type AccountScope, type OwnerProofBody } from '../../data/account-auth.solid.ts'
import { openAccountSheet } from '../account-sheet.solid.tsx'
import Button from '../Button.solid.tsx'
import { ProveOwner } from '../password/ProveOwner.solid.tsx'
import { toast } from '../password/password-core.ts'
import { errStyle } from '../password/password-fields.ts'
import { LAST_WAY_IN, meta, passkeyError, type PasskeyState } from './passkeys-core.ts'

export interface PasskeySheetProps {
  scope: AccountScope
  passkey: PasskeyListPasskeysItem
  title: string
  state: PasskeyState
  close: () => void
  done: (r: PasskeyList) => void
}

export function PasskeySheet(props: PasskeySheetProps) {
  const [name, setName] = createSignal(untrack(() => props.passkey.name) || '')
  const [busy, setBusy] = createSignal(false)
  const [err, setErr] = createSignal<string | null>(null)
  const save = async (ev: SubmitEvent) => {
    ev.preventDefault()
    if (busy()) return
    setBusy(true)
    setErr(null)
    try {
      props.done(await renamePasskey(props.scope, props.passkey.id ?? '', name()))
      props.close()
    } catch (e) {
      if (!props.scope.aborted) setErr(passkeyError(e))
    } finally {
      setBusy(false)
    }
  }
  const remove = () => {
    const scope = props.scope
    const passkey = props.passkey
    const title = props.title
    const state = props.state
    openAccountSheet((c) => (
      <RemovePasskeySheet
        scope={scope}
        passkey={passkey}
        title={title}
        state={state}
        close={c}
        done={(r) => {
          props.done(r)
          props.close()
        }}
      />
    ))
  }
  const info = () => meta(props.passkey)
  return (
    <>
      <h3>{props.title}</h3>
      <Show when={info()}>
        <div class="muted small" style={{ 'margin-bottom': '14px' }}>
          {info()}
        </div>
      </Show>
      <form onSubmit={save} novalidate>
        <input
          class="input"
          placeholder="Name, e.g. Work laptop"
          maxlength={40}
          value={name()}
          onInput={(e) => setName(e.currentTarget.value)}
        />
        <Show when={err()}>
          {(m) => (
            <div class="small" role="alert" style={errStyle}>
              {m()}
            </div>
          )}
        </Show>
        <div style={{ height: '12px' }} />
        <Button type="submit" variant="primary" disabled={busy()}>
          Save
        </Button>
      </form>
      <div style={{ height: '8px' }} />
      <Show when={!props.state.lastWayIn} fallback={<div class="dim small">{LAST_WAY_IN}</div>}>
        <button type="button" class="btn danger" disabled={busy()} onClick={remove}>
          Remove passkey
        </button>
      </Show>
    </>
  )
}

/* Removing one asks for the proof adding one does (proveOwner in api/server.js): a copied session
   must not choose which of the owner's passkeys is left. The proof is the confirmation, so it is
   asked on the sheet that says what removing means; any passkey of the profile may give it, this
   one included. Removing does not end a session the passkey opened — sessions are not tied to one
   (api/server.js) — which the sheet says, with the way to do that. */
function RemovePasskeySheet(props: PasskeySheetProps) {
  const remove = async (proof: OwnerProofBody) => {
    const r = await removePasskey(props.scope, props.passkey.id ?? '', proof)
    props.close()
    props.done(r)
    toast('Passkey removed')
  }
  return (
    <>
      <h3>Remove this passkey?</h3>
      <div class="small" style={{ 'font-weight': '600', 'margin-bottom': '6px' }}>
        {props.title}
      </div>
      <div class="muted small" style={{ 'margin-bottom': '6px' }}>
        It can no longer sign in to this profile. A device already signed in with it stays signed in. If it was lost,
        use Sign out everywhere.
      </div>
      <div class="dim small" style={{ 'margin-bottom': '14px' }}>
        First confirm that it is you.
      </div>
      <ProveOwner
        scope={props.scope}
        passkey
        password={props.state.password}
        explain={passkeyError}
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
