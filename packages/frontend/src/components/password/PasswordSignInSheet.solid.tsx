/** @jsxImportSource @solidjs/web */
// Sign in with name (or the profile's sign-in e-mail) and password, or — one tap away — redeem a reset
// code from the admin, which sets a new password and signs in (#118). In Solid (migration-plan.md, A5;
// was PasswordSignInSheet in PasswordAuth.tsx). `onPasskey`, when given, offers the passkey instead.
// The inputs carry the autocomplete names password managers look for, inside a real form.
import { createSignal, onSettled, Show } from 'solid-js'
import { webauthnOK, passwordLogin, passwordResetRedeem } from '../../lib/api.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'
import { MIN_PASSWORD, passwordError, signedIn, signInProblem } from './password-core.ts'
import { codeStyle, errStyle, field } from './password-fields.ts'

export function PasswordSignInSheet(props: { close: () => void; onPasskey?: (() => void) | null }) {
  const [mode, setMode] = createSignal<'signin' | 'reset'>('signin')
  const [name, setName] = createSignal('')
  const [pw, setPw] = createSignal('')
  const [code, setCode] = createSignal('')
  const [next, setNext] = createSignal('')
  const [again, setAgain] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  const [err, setErr] = createSignal<string | null>(null)
  let nameEl: HTMLInputElement | undefined
  onSettled(() => {
    const t = setTimeout(() => nameEl?.focus(), 250)
    return () => clearTimeout(t)
  })
  const reset = () => mode() === 'reset'
  const submit = async (ev: SubmitEvent) => {
    ev.preventDefault()
    if (busy()) return
    const n = name().trim()
    const bad = signInProblem({ reset: reset(), name: n, pw: pw(), code: code(), next: next(), again: again() })
    if (bad) {
      setErr(bad)
      return
    }
    setBusy(true)
    setErr(null)
    try {
      await signedIn(
        reset() ? await passwordResetRedeem(n, code().trim(), next()) : await passwordLogin(n, pw()),
        props.close,
      )
    } catch (e) {
      setErr(passwordError(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h3>{reset() ? 'Reset your password' : 'Sign in with password'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        {reset()
          ? 'Enter the code your admin gave you and choose a new password. It signs you out everywhere else.'
          : 'Use your profile name (or the e-mail you added to it) and your password.'}
      </div>
      <form onSubmit={submit} novalidate>
        {/* One field for both: the server looks an entry with an "@" up as an e-mail first. Not
          type="email", which would refuse a plain name. */}
        <input
          ref={(el) => (nameEl = el)}
          class="input"
          name="username"
          autocomplete="username"
          placeholder="Name or e-mail"
          maxlength={254}
          value={name()}
          onInput={(e) => setName(e.currentTarget.value)}
          {...field}
        />
        <div style={{ height: '10px' }} />
        <Show
          when={reset()}
          fallback={
            <input
              class="input"
              type="password"
              name="password"
              autocomplete="current-password"
              placeholder="Password"
              value={pw()}
              onInput={(e) => setPw(e.currentTarget.value)}
            />
          }
        >
          <input
            class="input"
            name="reset-code"
            autocomplete="one-time-code"
            placeholder="Reset code"
            maxlength={20}
            value={code()}
            onInput={(e) => setCode(e.currentTarget.value.toUpperCase())}
            {...field}
            style={codeStyle}
          />
          <div style={{ height: '10px' }} />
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
        </Show>
        <Show when={err()}>
          <div class="small" role="alert" style={errStyle}>
            {err()}
          </div>
        </Show>
        <div style={{ height: '12px' }} />
        <Button type="submit" variant="primary" disabled={busy()}>
          {reset() ? 'Set password & sign in' : 'Sign in'}
        </Button>
      </form>
      <div style={{ height: '8px' }} />
      <Button
        type="button"
        variant="ghost"
        class="dim"
        onClick={() => {
          setErr(null)
          setMode(reset() ? 'signin' : 'reset')
        }}
      >
        {reset() ? 'Sign in with password' : 'Have a reset code from your admin?'}
      </Button>
      <Show when={props.onPasskey && !reset() && webauthnOK()}>
        <div style={{ height: '8px' }} />
        <Button
          type="button"
          icon="fingerprint"
          onClick={() => {
            props.close()
            props.onPasskey?.()
          }}
        >
          Sign in with passkey
        </Button>
      </Show>
    </>
  )
}

export const openPasswordSignIn = (onPasskey?: (() => void) | null) =>
  openSolidSheet((close) => <PasswordSignInSheet close={close} onPasskey={onPasskey} />)
