/** @jsxImportSource @solidjs/web */
/* A code for another device (migration-plan.md, D1; was DeviceLinkSheet in Passkeys.tsx): after the
   same proof, the code itself and a way to copy the link that carries it. The other device either
   opens the link or types the code on its sign-in screen. When it expires the sheet says so, lets go
   of the code and offers a new one. The code lives only in this sheet: never stored, cached or kept
   after it closes, and one that comes back after the account changed is dropped (it expires unused). */
import { createEffect, createSignal, Match, Switch } from 'solid-js'
import type { CreateDeviceLink200 } from '../../generated/models/index.ts'
import { copyText } from '../../lib/clipboard.ts'
import { deviceLinkUrl } from '../../lib/device-link.ts'
import { createDeviceLink, type AccountScope } from '../../data/account-auth.solid.ts'
import Button from '../Button.solid.tsx'
import { ProveOwner } from '../password/ProveOwner.solid.tsx'
import { toast } from '../password/password-core.ts'
import { LINK_MINUTES, passkeyError } from './passkeys-core.ts'
import { createPasskeys } from './create-passkeys.solid.ts'

export function DeviceLinkSheet(props: { scope: AccountScope; close: () => void }) {
  const passkeys = createPasskeys(props.scope, () => true)
  const [link, setLink] = createSignal<CreateDeviceLink200 | null>(null) // { code, expires }
  const [expired, setExpired] = createSignal(false)
  createEffect(link, (l) => {
    if (!l) return
    setExpired(false)
    const timer = setTimeout(
      () => {
        setLink(null)
        setExpired(true)
      },
      Math.max(0, (l.expires ?? 0) - Date.now()),
    )
    return () => clearTimeout(timer)
  })
  const copy = async () => {
    const l = link()
    if (l && (await copyText(deviceLinkUrl(l.code ?? '')))) toast('Copied')
  }
  return (
    <>
      <h3>Add another device</h3>
      <Switch>
        <Match when={!passkeys.st()}>
          <div class="muted small">…</div>
        </Match>
        <Match when={expired()}>
          <div class="muted small" style={{ 'margin-bottom': '14px' }}>
            This code has expired.
          </div>
          <Button variant="primary" onClick={() => setExpired(false)}>
            Make a new code
          </Button>
        </Match>
        <Match when={link()}>
          {(l) => (
            <>
              <div class="muted small" style={{ 'margin-bottom': '14px' }}>
                {`Open the link on the other device, or open RepLedger there and enter the code on the sign-in screen. It works once, for ${LINK_MINUTES} minutes.`}
              </div>
              {/* Read out or typed character by character: left to right in every language. */}
              <div
                class="card"
                dir="ltr"
                style={{
                  'text-align': 'center',
                  'font-size': '1.5rem',
                  'font-weight': '700',
                  'letter-spacing': '.12em',
                  padding: '14px 0',
                }}
              >
                {l().code}
              </div>
              <div style={{ height: '12px' }} />
              <Button icon="copy" onClick={copy}>
                Copy link
              </Button>
            </>
          )}
        </Match>
        <Match when={passkeys.st()}>
          {(st) => (
            <>
              <div class="muted small" style={{ 'margin-bottom': '14px' }}>
                You get a code that lets your phone or another computer create a passkey for this profile. First confirm
                that it is you.
              </div>
              <ProveOwner
                scope={props.scope}
                passkey={st().passkeys.length > 0}
                password={st().password}
                explain={passkeyError}
                onProof={async (proof) => setLink(await createDeviceLink(props.scope, proof))}
              />
            </>
          )}
        </Match>
      </Switch>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}
