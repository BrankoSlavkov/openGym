// Admin → "Sign in with your identity provider": what the server was told (OIDC_*) and what it
// found at the provider, with a button that asks again. Renders nothing on an instance without
// OIDC. English only, like the rest of the admin dashboard.
import { useEffect, useState } from 'react'
import { adminOidc, adminOidcCheck } from '../generated/api.ts'
import type { OidcStatus } from '../generated/models/index.ts'
import { useStore } from '../store/useStore.ts'
import { oidcOn } from '../lib/oidc.ts'
import { Button } from './ui.tsx'
import { sx } from '../lib/sx.ts'
import { styles as adm } from '../views/Admin.styles.ts'

const when = (ts?: number | null) => (ts ? new Date(ts).toLocaleString() : 'never')
const yes = (v?: boolean) => (v ? 'on' : 'off')

export default function AdminOidc() {
  const config = useStore((s) => s.config)
  const on = oidcOn(config)
  const [st, setSt] = useState<OidcStatus | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const showError = (error: unknown) => setErr(error instanceof Error ? error.message : String(error))
  useEffect(() => {
    if (on) void adminOidc().then(setSt, showError)
  }, [on])
  if (!on) return null
  const check = () => {
    setBusy(true)
    void adminOidcCheck({ body: '{}' })
      .then(
        (r) => {
          setSt(r)
          setErr(null)
        },
        showError,
      )
      .finally(() => setBusy(false))
  }
  const ok = st?.reachable && (st.keys ?? 0) > 0
  const label = st?.label ?? 'SSO'
  const rows = st
    ? [
        ['Provider', st.issuer],
        ['Client', (st.clientId ?? '') + (st.confidential ? ' (with a secret)' : ' (public, PKCE only)')],
        ['Redirect URI', st.redirectUri],
        ['Scopes', st.scopes?.join(' ')],
        ['Groups claim', st.groupsClaim],
        [
          'Who may sign up',
          st.allowedGroups?.length
            ? 'members of ' + st.allowedGroups.join(', ')
            : st.roleRules
              ? 'whoever an access= rule lets in'
              : 'anyone your provider signs in',
        ],
        ['Role map rules', String(st.roleRules ?? 0)],
        ['Provider only', st.only ? 'on: passkeys and passwords sign in admins only' : 'off'],
        ['Link by verified e-mail', yes(st.linkByEmail)],
        [
          'Provider logout',
          st.logout ? 'on' : st.logoutAsked ? 'asked for, but the provider has no end_session_endpoint' : 'off',
        ],
        ['Signing keys', (st.keys ?? 0) + (st.algs?.length ? ' (' + st.algs.join(', ') + ')' : '')],
        ['Linked profiles', String(st.linked ?? 0)],
        ['Last good answer', when(st.lastOk)],
      ]
    : []
  return (
    <div className="card">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Identity provider</h2>
        <Button size="sm" icon="reset" onClick={check} disabled={busy}>
          {busy ? 'Checking…' : 'Check now'}
        </Button>
      </div>
      <div {...sx(null, adm.lead)}>
        {!st
          ? err || 'Loading…'
          : ok
            ? 'Sign-in with ' + label + ' is working: the provider answered and its signing keys are loaded.'
            : 'The provider has not answered properly yet, so nobody can sign in with ' +
              label +
              '. The last error says why.'}
      </div>
      {st && st.lastError && (
        <div className="small" role="alert" style={{ color: 'var(--red)', marginBottom: 10 }}>
          Last error ({when(st.lastErrorAt)}): {st.lastError}
        </div>
      )}
      {st && st.plainHttp && (
        <div className="small" style={{ color: 'var(--orange)', marginBottom: 10 }}>
          The provider is on plain http. Fine for a test, but tokens cross the network readable.
        </div>
      )}
      {rows.map(([k, v]) => (
        <div
          key={k}
          className="row between"
          style={{ padding: '6px 0', borderBottom: 'var(--hair) solid var(--sep)', gap: 12 }}
        >
          <span className="dim small">{k}</span>
          <span className="small" style={{ textAlign: 'end', overflowWrap: 'anywhere' }}>
            {v}
          </span>
        </div>
      ))}
    </div>
  )
}
