/** @jsxImportSource @solidjs/web */
// The ways in below the provider's button on the usual sign-in screen (views/Login.solid.tsx,
// migration-plan.md, A5): passkeys where this browser makes them, else a password where the instance
// takes one, else a plain word on why there is no way in from here.
import { Match, Show, Switch } from 'solid-js'
import { webauthnOK } from '../../lib/api.ts'
import Button from '../../components/Button.solid.tsx'
import { openLostAccess } from '../../components/LostAccess.solid.tsx'
import { openPasswordSignIn } from '../../components/password/PasswordSignInSheet.solid.tsx'
import { openDeviceLinkRedeem } from '../../components/passkeys/device-link-redeem.ts'
import { passkeySignIn } from './login-actions.ts'
import { openRegister } from './RegisterSheet.solid.tsx'

export function LoginWays(props: { sso: boolean; pwOn: boolean; canGuest: boolean }) {
  return (
    <Switch
      fallback={
        <Show when={!props.sso}>
          <div class="card small muted" style={{ 'text-align': 'start' }}>
            {props.canGuest
              ? "This browser doesn't do passkeys, but you can still use RepLedger locally on this device."
              : // Without passkeys and without the guest entrance there is no way in from this browser,
                // so say that plainly instead of offering a local profile that cannot be created.
                "This browser doesn't support passkeys, and this instance requires an account. Try a browser or device with passkey support."}
          </div>
        </Show>
      }
    >
      <Match when={webauthnOK()}>
        <Button variant={props.sso ? undefined : 'primary'} icon="fingerprint" onClick={passkeySignIn}>
          Sign in with passkey
        </Button>
        <div style={{ height: '10px' }} />
        <Show when={props.pwOn}>
          <Button icon="key" onClick={() => openPasswordSignIn()}>
            Sign in with password
          </Button>
          <div style={{ height: '10px' }} />
        </Show>
        <Button icon="plusCircle" onClick={openRegister}>
          Create new profile
        </Button>
        {/* Already signed in on another device: a code from there gives this one a passkey of
          its own (#95), instead of a new, empty profile. */}
        <div style={{ height: '10px' }} />
        <Button variant="ghost" class="dim" icon="qr" onClick={() => openDeviceLinkRedeem()}>
          Use a code from your other device
        </Button>
        {/* No device signs you in any more (#584): what to try, and where a recovery code goes. */}
        <Button variant="ghost" class="dim" onClick={openLostAccess}>
          Lost access?
        </Button>
        <Show when={props.canGuest}>
          <div style={{ height: '4px' }} />
        </Show>
      </Match>
      <Match when={props.pwOn}>
        <Show when={props.sso}>
          <div style={{ height: '4px' }} />
        </Show>
        {/* Plain http on a LAN address, or a browser without passkey support: the password is
          the way in, and the only way to create a profile from here. */}
        <div class="card small muted" style={{ 'text-align': 'start', 'margin-bottom': '14px' }}>
          This browser doesn't support passkeys. Sign in with your name and password instead.
        </div>
        <Button variant="primary" icon="key" onClick={() => openPasswordSignIn()}>
          Sign in with password
        </Button>
        <div style={{ height: '10px' }} />
        <Button icon="plusCircle" onClick={openRegister}>
          Create new profile
        </Button>
        <Button variant="ghost" class="dim" onClick={openLostAccess}>
          Lost access?
        </Button>
        <Show when={props.canGuest}>
          <div style={{ height: '10px' }} />
        </Show>
      </Match>
    </Switch>
  )
}
