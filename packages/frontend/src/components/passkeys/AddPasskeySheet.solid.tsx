/** @jsxImportSource @solidjs/web */
/* Adding a passkey from Settings (migration-plan.md, D1; was AddPasskeySheet in Passkeys.tsx): the
   proof first, then the passkey prompt — two taps rather than one, because each prompt wants a tap of
   its own (Safari refuses a second prompt opened from the same one), and a password, where that is
   the proof, is typed before either. What it is for: a security key, a password manager, a phone
   through the browser's own QR prompt. Another device that can open RepLedger itself is easier with a
   code (DeviceLinkSheet). */
import { createSignal, Show } from 'solid-js'
import type { AddPasskeyOptions200 } from '../../generated/models/index.ts'
import { createPasskey } from '../../lib/api.ts'
import { errorInfo } from '../../lib/error-info.ts'
import { addPasskeyOptions, addPasskeyVerify } from '../../data/account-auth.solid.ts'
import Button from '../Button.solid.tsx'
import { ProveOwner } from '../password/ProveOwner.solid.tsx'
import { toast } from '../password/password-core.ts'
import { errStyle } from '../password/password-fields.ts'
import { dismissed, passkeyError } from './passkeys-core.ts'
import type { PasskeySheetProps } from './PasskeySheet.solid.tsx'

export function AddPasskeySheet(props: Omit<PasskeySheetProps, 'passkey' | 'title'>) {
  // Blank to start with: what gets added here is rarely this browser (a key, a phone, a manager).
  const [name, setName] = createSignal('')
  const [ready, setReady] = createSignal<AddPasskeyOptions200 | null>(null) // { cid, options } once the proof went through
  const [busy, setBusy] = createSignal(false)
  const [err, setErr] = createSignal<string | null>(null)
  const create = async () => {
    if (busy()) return
    setBusy(true)
    setErr(null)
    try {
      const r = ready()
      if (!r?.options) throw new Error('No passkey options to create from')
      const credential = await createPasskey(r.options)
      props.done(await addPasskeyVerify(props.scope, r.cid, credential, name()))
      props.close()
      toast('Passkey added')
    } catch (e) {
      if (dismissed(e)) return
      setErr(passkeyError(e))
      // The server spent the challenge on that answer: a retry starts from the proof again.
      if (errorInfo(e).status) setReady(null)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h3>Add a passkey</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        {ready()
          ? 'Confirmed. Now create the new passkey; your browser will ask where to keep it.'
          : 'For this device, a security key, a password manager, or your phone through the browser’s own QR code. First confirm that it is you.'}
      </div>
      <input
        class="input"
        placeholder="Name, e.g. Work laptop"
        maxlength={40}
        value={name()}
        onInput={(e) => setName(e.currentTarget.value)}
      />
      <div style={{ height: '12px' }} />
      <Show
        when={ready()}
        fallback={
          <ProveOwner
            scope={props.scope}
            passkey={props.state.passkeys.length > 0}
            password={props.state.password}
            explain={passkeyError}
            onProof={async (proof) => setReady(await addPasskeyOptions(props.scope, proof))}
          />
        }
      >
        <Button variant="primary" icon="plus" disabled={busy()} onClick={create}>
          Create passkey
        </Button>
      </Show>
      <Show when={err()}>
        {(m) => (
          <div class="small" role="alert" style={errStyle}>
            {m()}
          </div>
        )}
      </Show>
    </>
  )
}
