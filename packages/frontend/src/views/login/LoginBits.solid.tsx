/** @jsxImportSource @solidjs/web */
// The pieces every form of the sign-in screen shares (views/Login.solid.tsx, migration-plan.md, A5):
// the page's frame with the logo, the identity provider's button, and what the provider said on the
// way back.
import { Show, type Element as SolidElement } from 'solid-js'
import BrandLogo from '../../components/BrandLogo.solid.tsx'
import Button from '../../components/Button.solid.tsx'
import { oidcErrorText } from '../../lib/oidc.ts'

const wrap = {
  display: 'flex',
  'flex-direction': 'column',
  'justify-content': 'center',
  'min-height': '78vh',
  'text-align': 'center',
} as const

export function LoginFrame(props: { children?: SolidElement }) {
  return (
    <div class="narrow" style={wrap}>
      {/* The official lockup (assets/logo), not an icon from the app's set. */}
      <h1 style={{ margin: '0 0 10px', display: 'flex', 'justify-content': 'center' }}>
        <BrandLogo size={36} />
      </h1>
      {props.children}
    </div>
  )
}

/** Sign in with the identity provider (OIDC), where the server offers it. */
export function SsoButton(props: { on: boolean; label: string; leaving: boolean; onGo: () => void }) {
  return (
    <Show when={props.on}>
      <Button
        variant="primary"
        icon="shield"
        onClick={() => props.onGo()}
        disabled={props.leaving}
        aria-busy={props.leaving ? 'true' : undefined}
      >
        {props.leaving ? `Off to ${props.label}…` : `Sign in with ${props.label}`}
      </Button>
      <div style={{ height: '10px' }} />
    </Show>
  )
}

/** Back from the provider with an error (not a cancel): said once, in red. */
export function SsoNote(props: { back: string | null; label: string }) {
  return (
    <Show when={props.back && props.back !== 'cancelled'}>
      <div
        class="card small"
        role="alert"
        style={{ 'text-align': 'start', 'margin-bottom': '14px', color: 'var(--red)' }}
      >
        {oidcErrorText(props.back, props.label)}
      </div>
    </Show>
  )
}
