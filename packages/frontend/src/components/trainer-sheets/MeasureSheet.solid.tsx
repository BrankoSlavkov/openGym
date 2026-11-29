/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { styles } from '../TrainerSheets.styles.ts'
import { createSignal, createMemo, For, Show } from 'solid-js'
import { readOps } from '../trainer-types.ts'
import { useUI } from '../../store/useUI.ts'
import { todayISO } from '../../lib/format.ts'
import { trainerError } from '../../lib/trainer-core.ts'
import { sendTrainerOps } from '../../data/trainer.solid.ts'
import { MEASUREMENT_FIELDS } from '../../lib/measurements.ts'
import { Button, NumberField } from '../ui.solid.ts'
import DateField from '../DateField.solid.tsx'
import type { MemberSheetProps } from './model.ts'
import { sentToast } from './model.ts'
import { landsLine } from './model.ts'
import type { FieldValue } from './model.ts'

/** A body check-in with the tape measure, in cm (body fat in %). */
export function MeasureSheet(props: MemberSheetProps & { level?: string }) {
  const toast = useUI.getState().toast
  const [d, setD] = createSignal(todayISO())
  const [vals, setVals] = createSignal<Record<string, FieldValue>>({})
  const [busy, setBusy] = createSignal(false)
  const [all, setAll] = createSignal(false)
  const values = createMemo(() =>
    Object.fromEntries(
      Object.entries(vals())
        .filter(([, v]) => v !== '' && v != null && +v > 0)
        .map(([k, v]) => [k, Number(v)]),
    ),
  )
  const go = () => {
    setBusy(true)
    sendTrainerOps({ memberId: props.member.id, ops: [{ op: 'measurement.put', d: d(), values: values() }] })
      .then((r) => {
        toast(sentToast(readOps(r), props.member))
        props.close()
        props.done?.()
      })
      .catch((e) => {
        setBusy(false)
        toast(trainerError(e))
      })
  }
  // Blood pressure stays the member's own: a trainer check-in is the tape and the body fat (api/trainers/ops.js).
  const fields = createMemo(() => MEASUREMENT_FIELDS.filter((f) => !f.pair && (all() || !f.optional)))
  return (
    <>
      <h3>{props.level === 'apply' ? 'Log a check-in' : 'Suggest a check-in'}</h3>
      <p class="intg-lead">Fill in what you measured, leave the rest. {landsLine(props.level)}</p>
      <DateField value={d()} max={todayISO()} onChange={setD} label="Date" />
      <div class="tr-card tr-edit-ex">
        <For each={fields()}>
          {(f) => (
            <div class="tr-set">
              <span class={sx('tr-set-l', styles.trSetL).class}>{f.label}</span>
              <NumberField
                value={vals()[f.key] ?? ''}
                onChange={(v) => setVals((x) => ({ ...x, [f.key]: v }))}
                nullable
                class="tr-num"
                aria-label={f.label}
              />
              <span class="muted">{f.kind === 'percent' ? '%' : 'cm'}</span>
            </div>
          )}
        </For>
        <Show when={!all()}>
          <Button size="xs" variant="plain" onClick={() => setAll(true)}>
            More measurements
          </Button>
        </Show>
      </div>
      <div style={{ height: '12px' }} />
      <Button variant="primary" icon="check" disabled={busy() || !Object.keys(values()).length} onClick={go}>
        {props.level === 'apply' ? 'Save' : 'Send'}
      </Button>
    </>
  )
}
