/** @jsxImportSource @solidjs/web */
/* "Confirm it is you" (migration-plan.md, D1; was ProveOwner in PasswordAuth.tsx): what the server
   asks before anything that adds or takes away a way in (proveOwner in api/server.js): a passkey this
   profile already has, or its current password where that counts. `passkey`: the profile has one.
   `password`: its password counts as proof — set, and the instance takes passwords (GET
   /api/account/passkeys → `password`). Hands the body the server takes to `onProof` — for a removal,
   the removal itself — and shows the refusal, worded by `explain`, when that throws. For a removal
   this step is the confirmation too, so `danger` colours it and `submitText` names the action on the
   password's button.

   A proof is made on the tap, for the one request it goes with, and never kept. A passkey prompt
   still open when the sheet closes is called off, and whatever a prompt answers after that is
   dropped: someone who backed out of removing a passkey must not have it removed by a prompt they
   no longer see. The same goes for a proof that comes back after the account changed (`scope`). */
import { createMemo, createSignal, onCleanup, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { webauthnOK, passkeyAssertion } from '../../lib/api.ts'
import { errorInfo } from '../../lib/error-info.ts'
import { oidcOn, oidcLabel, startWebSignIn } from '../../lib/oidc.ts'
import { accountScope, type AccountScope, type OwnerProofBody } from '../../data/account-auth.solid.ts'
import Button from '../Button.solid.tsx'
import { dismissed, passwordError } from './password-core.ts'
import { errStyle } from './password-fields.ts'

export type { OwnerProofBody }

export interface ProveOwnerProps {
  /** The profile has a passkey. */
  passkey?: boolean
  /** Its password counts as proof. */
  password?: boolean
  onProof: (proof: OwnerProofBody) => unknown
  explain?: (e: unknown) => string
  danger?: boolean
  submitText?: string
  /** The account the sheet was opened for; by default the one signed in as this step is drawn. */
  scope?: AccountScope
}

export function ProveOwner(props: ProveOwnerProps) {
  const name = useStore.select((s) => s.user?.name || '')
  // A profile linked to the server's identity provider can answer with a fresh sign-in there
  // (api/oidc/routes.ts providerProof).
  const config = useStore.select((s) => s.config)
  const linked = useStore.select((s) => !!s.user?.oidc)
  const withProvider = createMemo(() => linked() && oidcOn(config()))
  const scope = untrack(() => props.scope) ?? accountScope()
  const [pw, setPw] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  const [err, setErr] = createSignal<string | null>(null)
  let live = true
  let prompt: AbortController | null = null // a passkey prompt still open
  onCleanup(() => {
    live = false
    prompt?.abort()
  })
  const explain = (e: unknown) => (props.explain ?? passwordError)(e)
  const run = async (proof: (signal: AbortSignal) => Promise<OwnerProofBody>) => {
    if (busy()) return
    setBusy(true)
    setErr(null)
    const ctl = new AbortController()
    prompt = ctl
    try {
      const body = await proof(ctl.signal)
      if (!live || scope.aborted) return
      await props.onProof(body)
    } catch (e) {
      // Not signed in there recently enough: off to the provider, and back to Settings to try again.
      if (errorInfo(e).data?.code === 'reauth-required' && withProvider()) {
        startWebSignIn('reauth')
        return
      }
      if (live && !dismissed(e)) setErr(explain(e))
    } finally {
      if (prompt === ctl) prompt = null
      if (live) setBusy(false)
    }
  }
  const withPasskey = () => !!props.passkey && webauthnOK()
  const withPassword = (ev: SubmitEvent) => {
    ev.preventDefault()
    const current = pw()
    if (!current) {
      setErr('Enter your password.')
      return
    }
    void run(async () => ({ current }))
  }
  // A removal's buttons are red whichever proof carries it: each of them removes.
  const main = () => (props.danger ? 'danger' : 'primary')
  return (
    <>
      <Show when={withProvider()}>
        <Button variant={main()} icon="shield" disabled={busy()} onClick={() => run(async () => ({ provider: true }))}>
          {`Confirm with ${oidcLabel(config())}`}
        </Button>
        <Show when={withPasskey() || props.password}>
          <div style={{ height: '10px' }} />
        </Show>
      </Show>
      <Show when={withPasskey()}>
        <Button
          variant={withProvider() ? undefined : main()}
          icon="fingerprint"
          disabled={busy()}
          onClick={() => run((signal) => passkeyAssertion({ signal }))}
        >
          Confirm with a passkey
        </Button>
      </Show>
      <Show when={props.password}>
        <form onSubmit={withPassword} novalidate>
          <Show when={withPasskey()}>
            <div class="dim small" style={{ margin: '14px 0 8px', 'text-align': 'center' }}>
              or with your password
            </div>
          </Show>
          {/* Tells a password manager which account the password belongs to. */}
          <input type="text" name="username" autocomplete="username" value={name()} readonly hidden />
          <input
            class="input"
            type="password"
            name="current-password"
            autocomplete="current-password"
            placeholder="Current password"
            value={pw()}
            onInput={(e) => setPw(e.currentTarget.value)}
          />
          <div style={{ height: '10px' }} />
          <Button type="submit" variant={withPasskey() && !props.danger ? 'plain' : main()} disabled={busy()}>
            {props.submitText || 'Continue'}
          </Button>
        </form>
      </Show>
      {/* A profile with no passkey whose password no longer counts — the instance switched
        passwords off — has nothing left to answer with (docs/SELF_HOSTING.md). */}
      <Show when={!withPasskey() && !props.password && !withProvider()}>
        <div class="dim small">
          {props.passkey
            ? 'This browser cannot confirm with your passkey. Do this on a device that holds one.'
            : 'This profile has no passkey, and this server does not take passwords, so nothing here can confirm that it is you. Ask your admin.'}
        </div>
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
