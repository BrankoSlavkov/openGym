/** @jsxImportSource @solidjs/web */
// One token's sheet (Settings → API tokens): what it may do, when it was made and used, and Revoke.
import { createSignal } from 'solid-js'
import type { ApiToken, TokensRevoke200 } from '../../generated/models/index.ts'
import { useUI } from '../../store/useUI.ts'
import { fmtAgo } from '../../lib/format.ts'
import { endsLabel, errText, tokenLine } from '../../lib/api-tokens-core.ts'
import { revokeToken } from '../../data/index.solid.ts'
import { Section, Row, Button } from '../../components/ui.solid.ts'

export default function TokenDetail(props: {
  tok: ApiToken
  close: () => void
  onRevoked: (data: TokensRevoke200) => void
}) {
  const [busy, setBusy] = createSignal(false)
  const revoke = () => {
    setBusy(true)
    revokeToken(props.tok.id)
      .then((d) => {
        props.close()
        props.onRevoked(d)
      })
      .catch((e: unknown) => {
        setBusy(false)
        useUI.getState().toast(errText(e))
      })
  }
  return (
    <>
      <h3>{props.tok.name}</h3>
      <p class="intg-lead">{tokenLine(props.tok.scopes)}</p>
      <Section>
        <Row title="Starts with" value={<span translate="no">ogt_{props.tok.hint}…</span>} />
        <Row title="Made" value={props.tok.created === undefined ? 'Unknown' : fmtAgo(props.tok.created)} />
        <Row title="Last used" value={props.tok.used ? fmtAgo(props.tok.used) : 'Never used'} />
        <Row title="Ends" value={endsLabel(props.tok.exp)} />
      </Section>
      <div class="intg-btns">
        <Button variant="danger" icon="trash" disabled={busy()} onClick={revoke}>
          Revoke
        </Button>
        <Button onClick={() => props.close()}>Done</Button>
      </div>
    </>
  )
}
