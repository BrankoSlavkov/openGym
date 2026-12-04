/** @jsxImportSource @solidjs/web */
import { componentStyles } from '../TrainerSheets.styles.ts'
import { sx } from '../../solid/sx.ts'
import { createSignal } from 'solid-js'
import { readOps } from '../trainer-types.ts'
import { useUI } from '../../store/useUI.ts'
import { todayISO } from '../../lib/format.ts'
import { trainerError } from '../../lib/trainer-core.ts'
import { sendTrainerOps } from '../../data/trainer.solid.ts'
import { Button, NumberField } from '../ui.solid.ts'
import type { MemberSheetProps } from './model.ts'
import { sentToast } from './model.ts'

/** A weigh-in on the studio scale: written directly, or sent as a suggestion. */
export function WeighSheet(props: MemberSheetProps & { unit?: string; level?: string }) {
  const toast = useUI.getState().toast
  const [w, setW] = createSignal<number | string | null>('')
  const [busy, setBusy] = createSignal(false)
  const go = () => {
    setBusy(true)
    sendTrainerOps({ memberId: props.member.id, ops: [{ op: 'bodyweight.put', d: todayISO(), w: Number(w()) }] })
      .then((raw) => {
        const r = readOps(raw)
        toast(sentToast(r, props.member))
        props.close()
        props.done?.()
      })
      .catch((e) => {
        setBusy(false)
        toast(trainerError(e))
      })
  }
  return (
    <>
      <h3>{props.level === 'apply' ? 'Log a weigh-in' : 'Suggest a weigh-in'}</h3>
      <p class="intg-lead">
        {`Today, in ${props.unit}.`}{' '}
        {props.level === 'apply'
          ? 'It lands in their log with your name on it, and they can undo it.'
          : 'It waits for their yes.'}
      </p>
      <div class={sx('tr-weigh', componentStyles.trWeigh).class}>
        <NumberField value={w()} onChange={setW} nullable aria-label="Weight" autofocus />
        <span>{props.unit}</span>
      </div>
      <Button variant="primary" icon="scale" disabled={busy() || !(Number(w()) > 0)} onClick={go}>
        Save
      </Button>
    </>
  )
}
