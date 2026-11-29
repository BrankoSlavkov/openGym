/** @jsxImportSource @solidjs/web */
import { createSignal, createMemo, Show } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { TRAINER_DEFAULTS, leadScopes, sharesNothing } from '../../lib/sharing-scopes.ts'
import { consentWords, sharingError } from '../../lib/sharing-core.ts'
import { Section, Row, Button } from '../../components/ui.solid.ts'
import { connectTrainer, declineTrainerCode } from '../../data/sharing.solid.ts'
import { ScopeRows } from './ScopeRows.solid.tsx'
import type { ScopeMap } from './model.ts'
import type { CodeSheetProps } from './model.ts'
import { shareLine } from './model.ts'

export function ConsentSheet(props: CodeSheetProps) {
  const toast = useUI.getState().toast
  const [scopes, setScopes] = createSignal<ScopeMap>(() => props.preview.defaults || TRAINER_DEFAULTS)
  const mode = createMemo(() => props.preview.leadMode)
  const hasLead = createMemo(() => !!props.preview.gym && mode() !== 'none')
  const [lead, setLead] = createSignal<ScopeMap | null>(() => props.preview.leadDefaults || null)
  const [busy, setBusy] = createSignal(false)
  // The lead row follows the trainer row down as it is edited, never up past what was ticked.
  const shownLead = createMemo(() =>
    hasLead() ? leadScopes(mode(), scopes(), mode() === 'row' ? lead() : null) : null,
  )
  const nothing = createMemo(() => sharesNothing(scopes()))
  const yes = () => {
    setBusy(true)
    connectTrainer({
      code: props.code,
      scopes: scopes(),
      leadScopes: shownLead() ?? undefined,
      consent: props.preview.consent,
      lang: props.lang,
    })
      .then(() => {
        props.close()
        toast(`Sent. ${props.preview.trainer.name} confirms it next.`)
        props.done()
      })
      .catch((e) => {
        setBusy(false)
        toast(sharingError(e))
      })
  }
  const no = () => {
    declineTrainerCode({ code: props.code }).catch(() => {})
    props.close()
  }
  return (
    <>
      <h3>{`Connect with ${props.preview.trainer.name}?`}</h3>
      <Show when={props.preview.gym}>
        {(gym) => (
          <p class="intg-lead" style={{ 'margin-bottom': '6px' }}>
            {`Trainer at ${gym().name}`}
            {gym().contact ? (
              <>
                <br />
                {`Responsible: ${gym().contact}`}
              </>
            ) : null}
          </p>
        )}
      </Show>
      <Section
        title={`${props.preview.trainer.name} can`}
        footer={`${props.preview.trainer.name} sees only what is on here.`}
      >
        <ScopeRows scopes={scopes()} onChange={setScopes} />
      </Section>
      <Show when={hasLead()}>
        <Section
          title={props.preview.gym?.leads?.length ? `Gym lead (${props.preview.gym.leads.join(', ')})` : 'Gym lead'}
          footer="The gym lead only ever sees, never changes. Switch off what they should not see."
        >
          {mode() === 'row' ? (
            <ScopeRows scopes={shownLead() ?? {}} onChange={setLead} cap="view" ceiling={scopes()} />
          ) : (
            <Row title={shareLine(shownLead() ?? {})} />
          )}
        </Section>
      </Show>
      <p class="intg-lead">{consentWords(props.preview.consent)}</p>
      <Show when={nothing()}>
        <p class="intg-problem" role="alert" style={{ 'margin-bottom': '10px' }}>
          Share at least one thing, or tap Not now.
        </p>
      </Show>
      <Button variant="primary" disabled={busy() || nothing()} onClick={yes}>
        Connect
      </Button>
      <div style={{ height: '8px' }} />
      <Button onClick={no} disabled={busy()}>
        Not now
      </Button>
    </>
  )
}
