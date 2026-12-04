/** @jsxImportSource @solidjs/web */
// Settings → Account → Sign-in e-mail (migration-plan.md, D1; was EmailSheet in PasswordAuth.tsx).
// Two steps: the address first, checked here before any passkey prompt opens, then the proof, which
// carries the save. An address in use is only refused after the proof (the server's rule, so that
// asking costs something), and is said on the proof step.
import { createSignal, Show, untrack } from 'solid-js'
import { removeEmail, saveEmail, type OwnerProofBody } from '../../data/account-auth.solid.ts'
import { openAccountSheet } from '../account-sheet.solid.tsx'
import Button from '../Button.solid.tsx'
import { ProveOwner } from './ProveOwner.solid.tsx'
import { foldEmail, looksLikeEmail, toast } from './password-core.ts'
import { errStyle, field } from './password-fields.ts'
import type { AccountStatusSheetProps } from './PasswordRow.solid.tsx'

export function EmailSheet(props: AccountStatusSheetProps) {
  const [email, setEmail] = createSignal(untrack(() => props.status.email) || '')
  const [step, setStep] = createSignal<'edit' | 'confirm'>('edit')
  const [err, setErr] = createSignal<string | null>(null)
  const clean = () => email().trim()
  const passkey = () => (props.status.passkeys ?? 0) > 0
  const next = (ev: SubmitEvent) => {
    ev.preventDefault()
    const c = clean()
    const bad =
      !c || !looksLikeEmail(c)
        ? 'That is not an e-mail address.'
        : foldEmail(c) === props.status.email
          ? 'That is already your sign-in e-mail.'
          : null
    if (bad) {
      setErr(bad)
      return
    }
    setErr(null)
    setStep('confirm')
  }
  const save = async (proof: OwnerProofBody) => {
    await saveEmail(props.scope, clean(), proof)
    props.close()
    props.done()
    toast('E-mail saved')
  }
  const remove = () => {
    const scope = props.scope
    const status = props.status
    openAccountSheet((c) => (
      <RemoveEmailSheet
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
      <h3>{props.status.email ? 'Change sign-in e-mail' : 'Add a sign-in e-mail'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        Type it at “Sign in with password” instead of your profile name. We never send anything to it; a forgotten
        password is still reset by your admin.
      </div>
      <Show
        when={step() === 'confirm'}
        fallback={
          <>
            <form onSubmit={next} novalidate>
              <input
                class="input"
                type="email"
                name="email"
                autocomplete="email"
                inputmode="email"
                placeholder="E-mail address"
                maxlength={254}
                value={email()}
                onInput={(e) => setEmail(e.currentTarget.value)}
                {...field}
              />
              <Show when={err()}>
                {(m) => (
                  <div class="small" role="alert" style={errStyle}>
                    {m()}
                  </div>
                )}
              </Show>
              <div style={{ height: '12px' }} />
              <Button type="submit" variant="primary">
                Continue
              </Button>
            </form>
            <Show when={props.status.email}>
              <div style={{ height: '8px' }} />
              <button type="button" class="btn danger" onClick={remove}>
                Remove e-mail
              </button>
            </Show>
          </>
        }
      >
        <div class="small" style={{ 'margin-bottom': '6px', 'font-weight': '600', 'overflow-wrap': 'anywhere' }}>
          {clean()}
        </div>
        <div class="dim small" style={{ 'margin-bottom': '14px' }}>
          First confirm that it is you.
        </div>
        <ProveOwner
          scope={props.scope}
          passkey={passkey()}
          password={!!props.status.set}
          submitText="Save"
          onProof={save}
        />
        <div style={{ height: '8px' }} />
        <Button type="button" variant="ghost" class="dim" onClick={() => setStep('edit')}>
          Back
        </Button>
      </Show>
    </>
  )
}

function RemoveEmailSheet(props: AccountStatusSheetProps) {
  const remove = async (proof: OwnerProofBody) => {
    await removeEmail(props.scope, proof)
    props.close()
    props.done()
    toast('E-mail removed')
  }
  return (
    <>
      <h3>Remove your sign-in e-mail?</h3>
      <div class="muted small" style={{ 'margin-bottom': '6px' }}>
        Afterwards you sign in with your profile name only.
      </div>
      <div class="dim small" style={{ 'margin-bottom': '14px' }}>
        First confirm that it is you.
      </div>
      <ProveOwner
        scope={props.scope}
        passkey={(props.status.passkeys ?? 0) > 0}
        password={!!props.status.set}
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
