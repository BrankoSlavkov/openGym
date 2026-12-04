/** @jsxImportSource @solidjs/web */
// What the redeem sheet says (DeviceLinkRedeemSheet.solid.tsx): which profile the code joins, and,
// for a code of another profile than the one signed in here, the warning to go on only with a code
// from a device of one's own (login CSRF).
import { Show } from 'solid-js'
import type { StoreUser } from '../../store/useStore.ts'
import type { CheckedCode } from './passkeys-core.ts'

export function RedeemIntro(props: { joining: CheckedCode | null }) {
  return (
    <div class="muted small" style={{ 'margin-bottom': '14px' }}>
      {props.joining
        ? `Create a passkey on this device for the profile “${props.joining.name}”. It signs you in here from now on.`
        : 'Enter the code your other device shows under Settings → Account → Add another device. This device then gets a passkey of its own.'}
      {/* #551: an app that keeps its data on the phone has no account here, so no such row. */}
      <Show when={!props.joining}>
        <div style={{ 'margin-top': '6px' }}>
          No code on your phone? It only has one while it’s connected to this server: Settings → Account → Connect to my
          server.
        </div>
        <div style={{ 'margin-top': '6px' }}>A recovery code from your admin goes here too.</div>
      </Show>
    </div>
  )
}

export function RedeemWarning(props: { joining: CheckedCode; user: StoreUser | null }) {
  return (
    <div class="card small" style={{ 'text-align': 'start', 'margin-bottom': '14px' }}>
      <Show when={props.user}>
        {(user) => (
          <div style={{ 'margin-bottom': '8px' }}>
            {user().name === props.joining.name
              ? `This code is for a different profile that is also called “${props.joining.name}”, not the one this browser is signed in as. Adding it there signs yours out here.`
              : `This browser is signed in as “${user().name}”. Adding it to “${props.joining.name}” signs “${user().name}” out here.`}
          </div>
        )}
      </Show>
      <div>
        {`Only continue if this code comes from a device of your own. This browser is then signed in to “${props.joining.name}”, and what you log here goes to that profile.`}
      </div>
    </div>
  )
}
