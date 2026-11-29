/** @jsxImportSource @solidjs/web */
import { createMemo, Show } from 'solid-js'
import { useUI } from '../store/useUI.ts'
import { linkOidc, unlinkOidc } from '../data/account.solid.ts'
import type { OidcLinkBody, OidcUnlinkBody } from '../generated/models/index.ts'
import { oidcErrorText, startWebSignIn } from '../lib/oidc.ts'
import { passwordError } from './password/password-core.ts'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import { ProveOwner } from './oidc-react-parts.ts'
import type { OidcRowProps } from './OidcAccount.solid.tsx'

function oidcError(e: unknown, label: string) {
  const data = e && typeof e === 'object' && 'data' in e ? e.data : null
  const code = data && typeof data === 'object' && 'code' in data ? data.code : null
  if (code === 'last-way-in')
    return `${label} is the only way into this profile, so it stays linked. Add a passkey first.`
  if (code === 'already-linked') return oidcErrorText('already-linked', label)
  return passwordError(e)
}

export default function OidcSheet(props: {
  close: () => void
  linked: boolean
  label: string
  state: OidcRowProps['state']
  unlinked?: () => void
}) {
  const passkeys = createMemo(() => props.state?.passkeys?.length || 0)
  const password = createMemo(() => !!props.state?.password)
  const link = async (body: OidcLinkBody) => {
    const r = await linkOidc(body)
    if (!r.url) throw new Error('The sign-in link is unavailable.')
    startWebSignIn(r.url)
  }
  const unlink = async (body: OidcUnlinkBody) => {
    await unlinkOidc(body)
    props.close()
    props.unlinked?.()
    useUI.getState().toast(`Unlinked. ${props.label} no longer signs you in here.`)
  }
  const lastWayIn = () => props.linked && passkeys() === 0 && !password()
  return (
    <>
      <h3>{`Sign in with ${props.label}`}</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        {props.linked
          ? `This profile is linked to your ${props.label} account, so signing in there signs you in here.`
          : `Link your ${props.label} account and sign in with it from now on. Your passkeys keep working too. First a quick check that this is really you.`}
      </div>
      <Show
        when={!lastWayIn()}
        fallback={
          <div class="dim small">
            {`${props.label} is the only way into this profile, so it stays linked. Add a passkey first.`}
          </div>
        }
      >
        <ReactIsland
          component={ProveOwner}
          props={{
            passkey: passkeys() > 0,
            password: password(),
            danger: props.linked,
            submitText: props.linked ? 'Unlink' : 'Link',
            onProof: (body: OidcLinkBody | OidcUnlinkBody) => (props.linked ? unlink(body) : link(body)),
            explain: (e: unknown) => oidcError(e, props.label),
          }}
        />
      </Show>
    </>
  )
}
