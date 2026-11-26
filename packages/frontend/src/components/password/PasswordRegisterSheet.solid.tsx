/** @jsxImportSource @solidjs/web */
// The password sign-up form on its own sheet — Settings, in a browser that cannot make a passkey.
// In Solid (migration-plan.md, A5; was PasswordRegisterSheet in PasswordAuth.tsx).
import { createSignal } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { PasswordRegisterForm } from './PasswordRegisterForm.solid.tsx'

function PasswordRegisterSheet(props: { close: () => void }) {
  const inviteOnly = useStore.select((s) => !!s.config?.invite_only)
  const [name, setName] = createSignal('')
  const [code, setCode] = createSignal('')
  return (
    <>
      <h3>Create your profile</h3>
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
    </>
  )
}

export const openPasswordRegister = () => openSolidSheet((close) => <PasswordRegisterSheet close={close} />)
