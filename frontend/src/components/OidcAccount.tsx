// Settings → Account → "Sign in with {provider}": link this profile to the server's identity
// provider (OIDC), or unlink it. Linking asks the same proof as adding a passkey, then goes to
// the provider and back (api/oidc/routes.js); unlinking is refused while it is the last way in.
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { oidcLink, oidcUnlink } from '../generated/api.ts'
import type { OidcLinkBody, OidcUnlinkBody } from '../generated/models/index.ts'
import {
  oidcOn,
  oidcLabel,
  startWebSignIn,
  oidcArrival,
  clearOidcArrival,
  oidcErrorText,
  oidcOkText,
} from '../lib/oidc.ts'
import { Row } from './ui.tsx'
import { ProveOwner, passwordError } from './PasswordAuth.tsx'

const ui = () => useUI.getState()

function oidcError(e: unknown, label: string) {
  const data = e && typeof e === 'object' && 'data' in e ? e.data : null
  const code = data && typeof data === 'object' && 'code' in data ? data.code : null
  if (code === 'last-way-in')
    return `${label} is the only way into this profile, so it stays linked. Add a passkey first.`
  if (code === 'already-linked') return oidcErrorText('already-linked', label)
  return passwordError(e)
}

interface OidcRowProps {
  state?: { passkeys?: readonly unknown[]; password?: boolean } | null
  changed?: () => void
}

export function OidcRow({ state, changed }: OidcRowProps) {
  const config = useStore((s) => s.config)
  const user = useStore((s) => s.user)
  const [linked, setLinked] = useState(!!user?.oidc)
  useEffect(() => setLinked(!!user?.oidc), [user?.oidc])
  const label = oidcLabel(config)
  // Back from a link or a confirmation: say how it went, once.
  useEffect(() => {
    const a = oidcArrival()
    if (!a || a.ok === 'signed-in') return
    clearOidcArrival()
    if (a.ok === 'linked') setLinked(true)
    const msg = a.error ? oidcErrorText(a.error, label) : oidcOkText(a.ok, label)
    if (msg && a.error !== 'cancelled') ui().toast(msg)
  }, [])
  if (!oidcOn(config) || !user) return null
  const open = () =>
    ui().openSheet((close) => (
      <OidcSheet
        close={close}
        linked={linked}
        label={label}
        state={state}
        unlinked={() => {
          setLinked(false)
          changed?.()
        }}
      />
    ))
  return (
    <Row
      icon="shield"
      iconTint="var(--indigo)"
      title={`Sign in with ${label}`}
      accessory="chevron"
      subtitle={linked ? `Linked. ${label} signs you in here.` : 'Not linked yet.'}
      onClick={open}
    />
  )
}

export function OidcSheet({ close, linked, label, state, unlinked }: {
  close: () => void
  linked: boolean
  label: string
  state: OidcRowProps['state']
  unlinked?: () => void
}) {
  const passkeys = state?.passkeys?.length || 0
  const password = !!state?.password
  const link = async (body: OidcLinkBody) => {
    const r = await oidcLink(body)
    if (!r.url) throw new Error('The sign-in link is unavailable.')
    startWebSignIn(r.url)
  }
  const unlink = async (body: OidcUnlinkBody) => {
    await oidcUnlink(body)
    close()
    unlinked?.()
    ui().toast(`Unlinked. ${label} no longer signs you in here.`)
  }
  if (linked) {
    const last = passkeys === 0 && !password
    return (
      <>
        <h3>{`Sign in with ${label}`}</h3>
        <div className="muted small" style={{ marginBottom: 14 }}>
          {`This profile is linked to your ${label} account, so signing in there signs you in here.`}
        </div>
        {last ? (
          <div className="dim small">
            {`${label} is the only way into this profile, so it stays linked. Add a passkey first.`}
          </div>
        ) : (
          <ProveOwner
            passkey={passkeys > 0}
            password={password}
            danger
            submitText="Unlink"
            onProof={unlink}
            explain={(e) => oidcError(e, label)}
          />
        )}
      </>
    )
  }
  return (
    <>
      <h3>{`Sign in with ${label}`}</h3>
      <div className="muted small" style={{ marginBottom: 14 }}>
        {`Link your ${label} account and sign in with it from now on. Your passkeys keep working too. First a quick check that this is really you.`}
      </div>
      <ProveOwner
        passkey={passkeys > 0}
        password={password}
        submitText="Link"
        onProof={link}
        explain={(e) => oidcError(e, label)}
      />
    </>
  )
}
