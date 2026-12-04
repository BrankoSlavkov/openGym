/** @jsxImportSource @solidjs/web */
// Creating a profile from the sign-in screen, in Solid (migration-plan.md, A5; was RegisterSheet in
// Login.tsx): a name, then a passkey, or a password where the instance allows it (#118) and the only
// choice in a browser that cannot make a passkey. Where both work, the passkey stays the first one.
import { createSignal, onSettled, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { webauthnOK, passkeyRegister, passkeyError, bio } from '../../lib/api.ts'
import { passwordOn } from '../../lib/password-on.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../../components/Button.solid.tsx'
import Segmented from '../../components/ui/Segmented.solid.tsx'
import { PasswordRegisterForm } from '../../components/password/PasswordRegisterForm.solid.tsx'
import { dismissed, registered } from '../../components/password/password-core.ts'
import { codeStyle } from '../../components/password/password-fields.ts'

type How = 'passkey' | 'password'
const HOWS = [
  { value: 'passkey' as How, label: 'Passkey', icon: 'fingerprint' },
  { value: 'password' as How, label: 'Password', icon: 'key' },
]

function RegisterSheet(props: { close: () => void }) {
  const config = useStore.select((s) => s.config)
  const inviteOnly = () => !!config()?.invite_only
  const pwOn = () => passwordOn(config())
  const [name, setName] = createSignal('')
  const [code, setCode] = createSignal('')
  const [how, setHow] = createSignal<How>(webauthnOK() ? 'passkey' : 'password')
  let nameEl: HTMLInputElement | undefined
  onSettled(() => {
    const t = setTimeout(() => nameEl?.focus(), 250)
    // Boot already fetched this; retry here only if that attempt failed, so the invite field still
    // appears on an instance whose config arrived late rather than never.
    void useStore.getState().loadConfig()
    return () => clearTimeout(t)
  })
  const go = async () => {
    const n = name().trim()
    const toast = useUI.getState().toast
    if (!n) {
      toast('Enter a name')
      return
    }
    if (inviteOnly() && !code().trim()) {
      toast('An invite code is required')
      return
    }
    try {
      await registered(await passkeyRegister(n, code().trim()), props.close)
    } catch (e) {
      if (!dismissed(e)) useUI.getState().toast(passkeyError(e, 'Registration failed'))
    }
  }
  return (
    <>
      <h3>Create your profile</h3>
      <Show when={pwOn() && webauthnOK()}>
        <Segmented options={HOWS} value={how()} onChange={setHow} />
        <div style={{ height: '12px' }} />
      </Show>
      <Show
        when={pwOn() && how() === 'password'}
        fallback={
          <>
            <div class="muted small" style={{ 'margin-bottom': '14px' }}>
              {`Pick a name, then confirm with ${bio()}. The passkey lives on your device, so no password needed.`}
            </div>
            <input
              ref={(el) => (nameEl = el)}
              class="input"
              placeholder="Your name"
              maxlength={40}
              value={name()}
              onInput={(e) => setName(e.currentTarget.value)}
            />
            <Show when={inviteOnly()}>
              <div style={{ height: '10px' }} />
              <input
                class="input"
                placeholder="Invite code"
                maxlength={40}
                value={code()}
                onInput={(e) => setCode(e.currentTarget.value.toUpperCase())}
                style={codeStyle}
              />
              <div class="dim small" style={{ 'margin-top': '6px' }}>
                This app is invite-only. Enter the code you were given.
              </div>
            </Show>
            <div style={{ height: '12px' }} />
            <Button variant="primary" onClick={go}>
              Create passkey
            </Button>
          </>
        }
      >
        <div class="muted small" style={{ 'margin-bottom': '14px' }}>
          Pick a name and a password. You sign in with both.
        </div>
        <PasswordRegisterForm
          close={props.close}
          inviteOnly={inviteOnly()}
          name={name()}
          setName={setName}
          code={code()}
          setCode={setCode}
        />
      </Show>
    </>
  )
}

export const openRegister = () => openSolidSheet((close) => <RegisterSheet close={close} />)
