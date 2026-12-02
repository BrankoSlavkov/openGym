/** @jsxImportSource @solidjs/web */
// The sign-in screen, in Solid (migration-plan.md, A5; was Login.tsx). Shown to whoever is signed out,
// drawn lazily by App.solid.tsx so its icons stay out of the first load. Three forms: the demo build
// (only the local guest profile), an instance that signs everyone in with its identity provider
// (OIDC_ONLY, passkeys one tap further down for admins), and the usual passkey screen.
import { createSignal, Match, onSettled, Show, Switch, untrack } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { webauthnOK, bio } from '../lib/api.ts'
import { DEMO, REPO } from '../lib/demo.ts'
import { guestAllowed } from '../lib/guest.ts'
import { passwordOn } from '../lib/password-on.ts'
import { oidcOn, oidcOnly, oidcLabel, startWebSignIn, oidcArrival, clearOidcArrival } from '../lib/oidc.ts'
import Button from '../components/Button.solid.tsx'
import { LoginFrame, SsoButton, SsoNote } from './login/LoginBits.solid.tsx'
import { LoginWays } from './login/LoginWays.solid.tsx'
import { passkeySignIn, startGuest } from './login/login-actions.ts'

export default function Login() {
  const config = useStore.select((s) => s.config)
  const canGuest = () => guestAllowed(config())
  const pwOn = () => passwordOn(config())
  // Sign in with the identity provider (OIDC): first where the server offers it, the only button
  // with OIDC_ONLY, where passkeys are left for admins one tap further down.
  const sso = () => oidcOn(config())
  const label = () => oidcLabel(config())
  const ssoBack = untrack(() => oidcArrival()?.error || null)
  const [leaving, setLeaving] = createSignal(false)
  const [adminWay, setAdminWay] = createSignal(false)
  onSettled(() => {
    if (ssoBack) clearOidcArrival()
    // Back from the provider with the browser's back button: the page comes out of the cache as it
    // was left, so the button wakes up again.
    const f = () => setLeaving(false)
    window.addEventListener('pageshow', f)
    return () => window.removeEventListener('pageshow', f)
  })
  const ssoGo = () => {
    setLeaving(true)
    startWebSignIn()
  }
  const guestButton = () => (
    <Show when={canGuest()}>
      <Button variant="ghost" class="dim" onClick={startGuest}>
        Continue without account
      </Button>
    </Show>
  )

  return (
    <LoginFrame>
      <Switch>
        {/* Demo build: no backend to sign in against — the only way in is the local guest profile. */}
        <Match when={DEMO}>
          <div class="muted" style={{ 'margin-bottom': '30px' }}>
            Live demo. Everything stays in this browser.
          </div>
          <Button variant="primary" icon="play" onClick={startGuest}>
            Start the demo
          </Button>
          <div class="card small muted" style={{ 'text-align': 'start', 'margin-top': '16px' }}>
            This demo runs entirely in your browser on example data. Nothing is sent anywhere. Passkey sign-in and sync
            across your devices come with the RepLedger server, which you get by self-hosting it.
          </div>
          <div class="dim small" style={{ 'margin-top': '22px', 'line-height': '1.6' }}>
            <a href={REPO} target="_blank" rel="noopener">
              Self-host it in a minute →
            </a>
          </div>
        </Match>
        <Match when={oidcOnly(config())}>
          <div class="muted" style={{ 'margin-bottom': '34px' }}>
            Your workouts. Your weights. Your profile.
          </div>
          <SsoNote back={ssoBack} label={label()} />
          <SsoButton on={sso()} label={label()} leaving={leaving()} onGo={ssoGo} />
          {guestButton()}
          <div class="dim small" style={{ 'margin-top': '26px', 'line-height': '1.5' }}>
            {`This server signs everyone in with ${label()}. New here? Signing in makes your profile.`}
          </div>
          {/* The break-glass way: an admin's passkey still works when the provider is down. */}
          <Show when={webauthnOK()}>
            <Show
              when={adminWay()}
              fallback={
                <Button variant="ghost" class="dim" onClick={() => setAdminWay(true)} style={{ 'margin-top': '10px' }}>
                  Admin? Use your passkey
                </Button>
              }
            >
              <div style={{ height: '14px' }} />
              <Button icon="fingerprint" onClick={passkeySignIn}>
                Sign in with passkey
              </Button>
            </Show>
          </Show>
        </Match>
        <Match when>
          <div class="muted" style={{ 'margin-bottom': '34px' }}>
            Your workouts. Your weights. Your profile.
          </div>
          <SsoNote back={ssoBack} label={label()} />
          <SsoButton on={sso()} label={label()} leaving={leaving()} onGo={ssoGo} />
          <LoginWays sso={sso()} pwOn={pwOn()} canGuest={canGuest()} />
          {guestButton()}
          <div class="dim small" style={{ 'margin-top': '26px', 'line-height': '1.5' }}>
            {pwOn()
              ? `Passkeys use ${bio()}. A password works too, where passkeys do not.`
              : `Passkeys use ${bio()}. No passwords to remember.`}
            <br />
            {'Each profile keeps its own plan, workouts & body weight.'}
          </div>
        </Match>
      </Switch>
    </LoginFrame>
  )
}
