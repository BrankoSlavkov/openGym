/** @jsxImportSource @solidjs/web */
// The password half of creating a profile (#118), in Solid (migration-plan.md, A5; was
// PasswordRegisterForm in PasswordAuth.tsx). Name and invite code are the caller's state, so
// switching between passkey and password on the sign-up sheet keeps what was typed.
import { createSignal, Show } from 'solid-js'
import { passwordRegister } from '../../lib/api.ts'
import Button from '../Button.solid.tsx'
import { MIN_PASSWORD, passwordError, registered, registerProblem } from './password-core.ts'
import { codeStyle, errStyle, field } from './password-fields.ts'

export interface PasswordRegisterFormProps {
  close: () => void
  inviteOnly: boolean
  name: string
  setName: (name: string) => void
  code: string
  setCode: (code: string) => void
}

export function PasswordRegisterForm(props: PasswordRegisterFormProps) {
  const [email, setEmail] = createSignal('')
  const [pw, setPw] = createSignal('')
  const [again, setAgain] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  const [err, setErr] = createSignal<string | null>(null)
  const submit = async (ev: SubmitEvent) => {
    ev.preventDefault()
    if (busy()) return
    const n = props.name.trim()
    const mail = email().trim()
    const bad = registerProblem({
      name: n,
      email: mail,
      inviteOnly: props.inviteOnly,
      code: props.code,
      pw: pw(),
      again: again(),
    })
    if (bad) {
      setErr(bad)
      return
    }
    setBusy(true)
    setErr(null)
    try {
      await registered(await passwordRegister(n, pw(), props.code.trim(), mail), props.close)
    } catch (e) {
      setErr(passwordError(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} novalidate>
      <input
        class="input"
        name="username"
        autocomplete="username"
        placeholder="Your name"
        maxlength={40}
        value={props.name}
        onInput={(e) => props.setName(e.currentTarget.value)}
        {...field}
      />
      <div style={{ height: '10px' }} />
      <input
        class="input"
        type="email"
        name="email"
        autocomplete="email"
        inputmode="email"
        placeholder="E-mail (optional)"
        maxlength={254}
        value={email()}
        onInput={(e) => setEmail(e.currentTarget.value)}
        {...field}
      />
      <div class="dim small" style={{ 'margin-top': '6px' }}>
        Lets you sign in with it instead of your name. Nothing is ever sent to it.
      </div>
      <Show when={props.inviteOnly}>
        <div style={{ height: '10px' }} />
        <input
          class="input"
          placeholder="Invite code"
          maxlength={40}
          value={props.code}
          onInput={(e) => props.setCode(e.currentTarget.value.toUpperCase())}
          style={codeStyle}
        />
        <div class="dim small" style={{ 'margin-top': '6px' }}>
          This app is invite-only. Enter the code you were given.
        </div>
      </Show>
      <div style={{ height: '10px' }} />
      <input
        class="input"
        type="password"
        name="new-password"
        autocomplete="new-password"
        placeholder="Password"
        value={pw()}
        onInput={(e) => setPw(e.currentTarget.value)}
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
        <div class="small" role="alert" style={errStyle}>
          {err()}
        </div>
      </Show>
      <div style={{ height: '12px' }} />
      <Button type="submit" variant="primary" disabled={busy()}>
        Create profile
      </Button>
    </form>
  )
}
