/** @jsxImportSource @solidjs/web */
import { createSignal, onSettled, Show } from 'solid-js'
import { readCode, type CodeMade, type GymRef } from '../trainer-types.ts'
import { useUI } from '../../store/useUI.ts'
import { trainerError } from '../../lib/trainer-core.ts'
import { makeGymCode } from '../../data/trainer.solid.ts'
import { Button } from '../ui.solid.ts'
import { CodeCard } from './CodeCard.solid.tsx'

/** The gym's join code (gym leads): members join the gym, no trainer involved. */
export function GymCodeSheet(props: { gym: GymRef; close: () => void }) {
  const toast = useUI.getState().toast
  const [made, setMade] = createSignal<CodeMade | null>(null)
  onSettled(() => {
    makeGymCode({ gymId: props.gym.id })
      .then((r) => setMade(readCode(r)))
      .catch((e) => {
        toast(trainerError(e))
        props.close()
      })
  })
  return (
    <>
      <h3>{`Join ${props.gym.name}`}</h3>
      <p class="intg-lead">Put it on the front desk. Whoever enters it joins the gym and chooses what you see.</p>
      <Show when={made()} fallback={<p class="muted small">Loading…</p>}>
        {(made) => <CodeCard code={made().code} link={made().link} expires={made().expires} uses={made().maxUses} />}
      </Show>
      <Button onClick={props.close}>Done</Button>
    </>
  )
}
