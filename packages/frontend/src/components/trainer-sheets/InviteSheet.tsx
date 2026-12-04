/** @jsxImportSource @solidjs/web */
import { createSignal, createMemo, Show } from 'solid-js'
import { readCode, type CodeMade, type TrainerOverview } from '../trainer-types.ts'
import { useUI } from '../../store/useUI.ts'
import { trainerError } from '../../lib/trainer-core.ts'
import { makeTrainerCode } from '../../data/trainer.solid.ts'
import { Section, Row, SelectRow, Button, NumberField } from '../ui.solid.ts'
import { CodeCard } from './CodeCard.solid.tsx'

/** "Connect a member": private or for one of the trainer's gyms, one person or a whole class. */
export function InviteSheet(props: { overview: TrainerOverview | null; close: () => void }) {
  const toast = useUI.getState().toast
  const gyms = createMemo(() => props.overview?.gyms || [])
  const where = createMemo(() => [
    ...gyms()
      .filter((g) => !g.disabled)
      .map((g) => ({ value: g.id, label: g.name })),
    ...(props.overview?.canInviteFree ? [{ value: '', label: 'Private client' }] : []),
  ])
  const [gym, setGym] = createSignal(() => where()[0]?.value ?? '')
  const [uses, setUses] = createSignal(1)
  const [made, setMade] = createSignal<CodeMade | null>(null)
  const [busy, setBusy] = createSignal(false)
  const go = () => {
    setBusy(true)
    makeTrainerCode({ gymId: gym() || undefined, maxUses: uses(), days: 7 })
      .then((r) => setMade(readCode(r)))
      .catch((e) => toast(trainerError(e)))
      .finally(() => setBusy(false))
  }
  return (
    <Show
      when={where().length}
      fallback={
        <>
          <h3>Connect a member</h3>
          <p class="intg-lead">You are not a trainer anywhere yet. An admin or gym lead can change that.</p>
          <Button onClick={props.close}>Close</Button>
        </>
      }
    >
      <>
        <h3>Connect a member</h3>
        <Show
          when={made()}
          fallback={
            <>
              <p class="intg-lead">
                {
                  'They open the link or type the code in Trainer & gym, pick what to share, and you confirm. Nothing moves before that.'
                }
              </p>
              <Section>
                <Show when={where().length > 1}>
                  <SelectRow
                    icon="mapPin"
                    iconTint="var(--green)"
                    title="For"
                    value={gym()}
                    options={where()}
                    onChange={setGym}
                  />
                </Show>
                <Row icon="person" iconTint="var(--blue)" title="How many people">
                  <NumberField
                    class="tr-num"
                    value={uses()}
                    decimal={false}
                    onChange={(v) => setUses(Math.max(1, Math.min(200, Math.round(+v || 1))))}
                    aria-label="How many people"
                  />
                </Row>
              </Section>
              <p class="sect-f" style={{ 'margin-top': '-6px' }}>
                One code for a whole class works too. It runs out after 7 days.
              </p>
              <Button variant="primary" icon="qr" disabled={busy()} onClick={go}>
                Make a code
              </Button>
            </>
          }
        >
          {(made) => (
            <>
              <CodeCard
                code={made().code}
                link={made().link}
                expires={made().expires}
                uses={made().maxUses > 1 ? made().maxUses : 0}
              />
              <p class="intg-lead">This is the only time the code is shown. Make a new one any time.</p>
              <Button onClick={props.close}>Done</Button>
            </>
          )}
        </Show>
      </>
    </Show>
  )
}
