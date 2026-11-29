/** @jsxImportSource @solidjs/web */
import { action, createOptimistic, createEffect, createSignal, createMemo, Show, For } from 'solid-js'
// Admin → "Sign in with your identity provider": what the server was told (OIDC_*) and what it
// found at the provider, with a button that asks again. Renders nothing on an instance without
// OIDC. English only, like the rest of the admin dashboard.

import { checkAdminOidc, getAdminOidc } from '../data/account.solid.ts'
import { readFresh } from '../data/session.solid.ts'
import type { OidcStatus } from '../generated/models/index.ts'
import { useStore } from '../store/useStore.ts'
import { oidcOn } from '../lib/oidc.ts'
import { Button } from './ui.solid.ts'
import { sx } from '../solid/sx.ts'
import { styles as adm } from '../views/Admin.styles.ts'

const when = (ts?: number | null) => (ts ? new Date(ts).toLocaleString() : 'never')
const yes = (v?: boolean) => (v ? 'on' : 'off')

export default function AdminOidc() {
  const config = useStore.select((s) => s.config)
  const on = createMemo(() => oidcOn(config()))
  const [st, setSt] = createSignal<OidcStatus | null>(null)
  const [err, setErr] = createSignal<string | null>(null)
  const [busy, setBusy] = createOptimistic(false)
  const showError = (error: unknown) => setErr(error instanceof Error ? error.message : String(error))
  createEffect(on, (enabled) => {
    if (enabled) void readFresh(getAdminOidc).then(setSt, showError)
  })
  const check = action(function* () {
    setBusy(true)
    try {
      const status: OidcStatus = yield checkAdminOidc()
      setSt(status)
      setErr(null)
    } catch (error) {
      showError(error)
    }
  })
  const ok = createMemo(() => st()?.reachable && (st()?.keys ?? 0) > 0)
  const label = createMemo(() => st()?.label ?? 'SSO')
  const rows = createMemo(() => {
    const status = st()
    return status
      ? [
          ['Provider', status.issuer],
          ['Client', (status.clientId ?? '') + (status.confidential ? ' (with a secret)' : ' (public, PKCE only)')],
          ['Redirect URI', status.redirectUri],
          ['Scopes', status.scopes?.join(' ')],
          ['Groups claim', status.groupsClaim],
          [
            'Who may sign up',
            status.allowedGroups?.length
              ? 'members of ' + status.allowedGroups.join(', ')
              : status.roleRules
                ? 'whoever an access= rule lets in'
                : 'anyone your provider signs in',
          ],
          ['Role map rules', String(status.roleRules ?? 0)],
          ['Provider only', status.only ? 'on: passkeys and passwords sign in admins only' : 'off'],
          ['Link by verified e-mail', yes(status.linkByEmail)],
          [
            'Provider logout',
            status.logout
              ? 'on'
              : status.logoutAsked
                ? 'asked for, but the provider has no end_session_endpoint'
                : 'off',
          ],
          ['Signing keys', (status.keys ?? 0) + (status.algs?.length ? ' (' + status.algs.join(', ') + ')' : '')],
          ['Linked profiles', String(status.linked ?? 0)],
          ['Last good answer', when(status.lastOk)],
        ]
      : []
  })
  return (
    <Show when={on()}>
      <div class="card">
        <div class="row between">
          <h2 style={{ margin: '0' }}>Identity provider</h2>
          <Button size="sm" icon="reset" onClick={check} disabled={busy()}>
            {busy() ? 'Checking…' : 'Check now'}
          </Button>
        </div>
        <div {...sx(null, adm.lead)}>
          {!st()
            ? err() || 'Loading…'
            : ok()
              ? 'Sign-in with ' + label() + ' is working: the provider answered and its signing keys are loaded.'
              : 'The provider has not answered properly yet, so nobody can sign in with ' +
                label() +
                '. The last error says why.'}
        </div>
        <Show when={st()?.lastError}>
          <div class="small" role="alert" style={{ color: 'var(--red)', 'margin-bottom': '10px' }}>
            Last error ({when(st()?.lastErrorAt)}): {st()?.lastError}
          </div>
        </Show>
        <Show when={st()?.plainHttp}>
          <div class="small" style={{ color: 'var(--orange)', 'margin-bottom': '10px' }}>
            The provider is on plain http. Fine for a test, but tokens cross the network readable.
          </div>
        </Show>
        <For each={rows()} keyed={([key]) => key}>
          {(row) => (
            <div
              class="row between"
              style={{ padding: '6px 0', 'border-bottom': 'var(--hair) solid var(--sep)', gap: '12px' }}
            >
              <span class="dim small">{row()[0]}</span>
              <span class="small" style={{ 'text-align': 'end', 'overflow-wrap': 'anywhere' }}>
                {row()[1]}
              </span>
            </div>
          )}
        </For>
      </div>
    </Show>
  )
}
