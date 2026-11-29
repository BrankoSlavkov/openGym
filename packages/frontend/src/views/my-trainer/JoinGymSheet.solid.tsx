/** @jsxImportSource @solidjs/web */
import { createSignal, createMemo, Show } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { sharingError } from '../../lib/sharing-core.ts'
import { Section, Button } from '../../components/ui.solid.ts'
import { connectTrainer } from '../../data/sharing.solid.ts'
import { ScopeRows } from './ScopeRows.solid.tsx'
import type { ScopeMap } from './model.ts'
import type { CodeSheetProps } from './model.ts'

// A gym's join code (GY-…): no trainer, only the gym lead row, under the lead text.
const LEAD_CONSENT =
  'You are joining this gym. Its gym lead sees your name and the categories you mark here, never more than view. You can change this or leave the gym any time, and it stops working the moment you do.'

export function JoinGymSheet(props: CodeSheetProps) {
  const toast = useUI.getState().toast
  const mode = createMemo(() => props.preview.leadMode)
  const [lead, setLead] = createSignal<ScopeMap>(() => props.preview.leadDefaults || {})
  const [busy, setBusy] = createSignal(false)
  const yes = () => {
    setBusy(true)
    connectTrainer({
      code: props.code,
      scopes: {},
      leadScopes: lead(),
      consent: props.preview.consent,
      lang: props.lang,
    })
      .then(() => {
        props.close()
        toast(`Welcome to ${gym().name}`)
        props.done()
      })
      .catch((e) => {
        setBusy(false)
        toast(sharingError(e))
      })
  }
  const gym = createMemo(() => props.preview.gym || { id: '', name: '' })
  return (
    <Show
      when={!props.preview.member}
      fallback={
        <>
          <h3>{gym().name}</h3>
          <p class="intg-lead">You are in this gym already.</p>
          <Button onClick={props.close}>Close</Button>
        </>
      }
    >
      <>
        <h3>{`Join ${gym().name}?`}</h3>
        <Show when={gym().contact}>
          <p class="intg-lead" style={{ 'margin-bottom': '6px' }}>
            {`Responsible: ${gym().contact}`}
          </p>
        </Show>
        {mode() !== 'none' ? (
          <Section
            title={gym().leads?.length ? `Gym lead (${gym().leads?.join(', ')})` : 'Gym lead'}
            footer="The gym lead only ever sees, never changes. Switch off what they should not see."
          >
            <ScopeRows scopes={lead()} onChange={setLead} cap="view" />
          </Section>
        ) : (
          <p class="intg-lead">The gym lead sees your name, nothing else.</p>
        )}
        <p class="intg-lead">
          {props.preview.consent?.text === LEAD_CONSENT ? LEAD_CONSENT : props.preview.consent?.text}
        </p>
        <Button variant="primary" disabled={busy()} onClick={yes}>
          Join
        </Button>
        <div style={{ height: '8px' }} />
        <Button onClick={props.close} disabled={busy()}>
          Not now
        </Button>
      </>
    </Show>
  )
}
