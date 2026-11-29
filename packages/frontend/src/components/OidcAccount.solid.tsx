/** @jsxImportSource @solidjs/web */
import { createSignal, createMemo, createEffect, onSettled, untrack, Show, lazy, Loading, Errored } from 'solid-js'
// Settings → Account → "Sign in with {provider}": link this profile to the server's identity
// provider (OIDC), or unlink it. Linking asks the same proof as adding a passkey, then goes to
// the provider and back (api/oidc/routes.js); unlinking is refused while it is the last way in.

import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { oidcOn, oidcLabel, oidcArrival, clearOidcArrival, oidcErrorText, oidcOkText } from '../lib/oidc.ts'
import { Row } from './ui.solid.ts'

const ui = () => useUI.getState()

export interface OidcRowProps {
  state?: { passkeys?: readonly unknown[]; password?: boolean } | null
  changed?: () => void
}

export default function OidcRow(props: OidcRowProps) {
  const config = useStore.select((s) => s.config)
  const user = useStore.select((s) => s.user)
  const [linked, setLinked] = createSignal(() => !!user()?.oidc)
  createEffect(
    () => !!user()?.oidc,
    (value) => {
      setLinked(value)
    },
  )
  const label = createMemo(() => oidcLabel(config()))
  // Back from a link or a confirmation: say how it went, once.
  onSettled(() => {
    const a = oidcArrival()
    if (!a || a.ok === 'signed-in') return
    clearOidcArrival()
    if (a.ok === 'linked') setLinked(true)
    const name = untrack(label)
    const msg = a.error ? oidcErrorText(a.error, name) : oidcOkText(a.ok, name)
    if (msg && a.error !== 'cancelled') ui().toast(msg)
  })
  const open = () => {
    const snapshot = { linked: linked(), label: label(), state: props.state }
    openSolidSheet((close) => (
      <Errored fallback={<div class="muted small">Failed to load</div>}>
        <Loading fallback={null}>
          <LazyOidcSheet
            {...snapshot}
            close={close}
            unlinked={() => {
              setLinked(false)
              props.changed?.()
            }}
          />
        </Loading>
      </Errored>
    ))
  }
  return (
    <Show when={oidcOn(config()) && user()}>
      <Row
        icon="shield"
        iconTint="var(--indigo)"
        title={`Sign in with ${label()}`}
        accessory="chevron"
        subtitle={linked() ? `Linked. ${label()} signs you in here.` : 'Not linked yet.'}
        onClick={open}
      />
    </Show>
  )
}

const LazyOidcSheet = lazy(() => import('./OidcSheet.solid.tsx'))
