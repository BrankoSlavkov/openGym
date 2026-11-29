/** @jsxImportSource @solidjs/web */
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { styles } from '../Measurements.styles.ts'
import { useStore } from '../../store/useStore.ts'
import DateField from '../../components/DateField.solid.tsx'
import { Button, NumberField } from '../../components/ui.solid.ts'
import { todayISO } from '../../lib/format.ts'
import {
  bpProblem,
  emptyMeasurement,
  enabledMeasurementFields,
  fromMeasurementDisplay,
  lengthUnitOf,
  MEASUREMENT_FIELDS,
  MEASUREMENT_NOTE_MAX,
  measurementEntryHasValues,
  measurementUnit,
  normalizeMeasurementEntry,
  zeroIsReading,
} from '../../lib/measurements.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { fieldUnit, sameMeasurementState, shownValue, toast, update } from './measurement-view.ts'

function MeasurementLog(props: { sourceDate: string | null; close: () => void }) {
  const S = useStore.select((s) => s.S, sameMeasurementState)
  const source = createMemo(() => (props.sourceDate ? S().measurements.find((e) => e.d === props.sourceDate) : null))
  const fields = createMemo(() => {
    const entry = source()
    const fields = enabledMeasurementFields(S())
    // Editing must expose populated fields even if the user disabled them after logging.
    if (entry) {
      for (const f of MEASUREMENT_FIELDS) {
        if (entry[f.key] != null && !fields.some((x) => x.key === f.key)) fields.push(f)
      }
      for (const o of entry.other || []) {
        if (o.value != null && !fields.some((x) => x.key === 'other:' + o.id)) {
          // Under the field's name now: a reading keeps the name it was logged under (#1009 renames).
          const def = (S().customMeasurements || []).find((c) => c.id === o.id)
          fields.push({ key: 'other:' + o.id, label: def?.name || o.name, unit: o.unit, custom: true, group: 'Other' })
        }
      }
    }
    return fields
  })
  const lengths = createMemo(() => lengthUnitOf(S()))
  const formFields = createMemo(() => {
    const list = fields()
    return list.some((f) => f.key === 'bpSys') ? list.filter((f) => f.key !== 'bpDia') : list
  })
  const [date, setDate] = createSignal(untrack(() => source()?.d || todayISO()))
  const [values, setValues] = createSignal<Record<string, number | null>>(
    untrack(() => Object.fromEntries(fields().map((f) => [f.key, shownValue(source(), f, lengths())]))),
  )
  const [note, setNote] = createSignal(untrack(() => source()?.note || ''))

  const save = () => {
    const S = useStore.getState().S
    const entry = source()
    const day = date()
    const readings = values()
    const lengths = lengthUnitOf(S)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayISO()) {
      toast('Choose a valid date')
      return
    }
    if (day !== props.sourceDate && S.measurements.some((e) => e.d === day)) {
      toast('That date already has measurements. Edit it instead.')
      return
    }
    // Blood pressure (#313) is one reading of two numbers: both or neither, the top one higher.
    const bp = { sys: readings.bpSys ?? null, dia: readings.bpDia ?? null, pulse: readings.pulse ?? null }
    const bpWhy = bpProblem(bp)
    if (bpWhy) {
      toast(
        bpWhy === 'pair'
          ? 'Blood pressure takes both numbers, like 120 over 80.'
          : bpWhy === 'order'
            ? 'The first number is the higher one, like 120 over 80.'
            : bpWhy === 'pulse'
              ? 'That pulse looks off. Check it again?'
              : 'That blood pressure looks off. Check it again?',
      )
      return
    }
    const base = entry
      ? normalizeMeasurementEntry(entry, S.customMeasurements)
      : emptyMeasurement(day, S.customMeasurements)
    base.d = day
    base.t =
      entry && day === entry.d ? entry.t : day === todayISO() ? Date.now() : new Date(day + 'T12:00:00').getTime()
    for (const field of fields()) {
      const raw = readings[field.key]
      const shown = measurementUnit(lengths, field)
      const percent = shown === '%'
      const value = raw == null || (raw === 0 && !zeroIsReading(shown)) ? null : Math.round(+raw * 10) / 10
      if (percent && value != null && (value < 0 || value > 100)) {
        toast(
          field.key === 'bodyFat'
            ? 'Body fat must be between 0 and 100%.'
            : `${field.label} must be between 0 and 100%.`,
        )
        return
      }
      if (field.custom) {
        const item = base.other.find((o) => o.id === field.key.slice(6))
        if (item) {
          item.value = fromMeasurementDisplay(value, lengths, field)
          if (field.unit) item.unit = field.unit
        }
      } else if (field.key === 'bodyFat') {
        base.bodyFat = value
      } else {
        const builtin = MEASUREMENT_FIELDS.find((candidate) => candidate.key === field.key)
        if (builtin) base[builtin.key] = value == null ? null : fromMeasurementDisplay(value, lengths, field)
      }
    }
    const cleanNote = note().trim().slice(0, MEASUREMENT_NOTE_MAX)
    if (cleanNote) base.note = cleanNote
    else delete base.note
    if (!measurementEntryHasValues(base) && !cleanNote) {
      toast('Enter at least one measurement')
      return
    }
    // `t` is when the check-in was last saved: the newer one of a day wins a sync merge, the
    // way a weigh-in's does. The chart places it by its date, not by this.
    base.t = Date.now()
    update((state) => {
      if (props.sourceDate) state.measurements = state.measurements.filter((e) => e.d !== props.sourceDate)
      state.measurements.push(base)
    })
    props.close()
    toast('Measurements saved')
  }

  return (
    <>
      <h3>{source() ? 'Edit measurements' : 'Log measurements'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Fill only what you measured today. Empty fields stay empty.
      </div>
      <label class="measure-date">
        <span>Date</span>
        <DateField value={date()} max={todayISO()} onChange={setDate} label="Date" />
      </label>
      <Show when={formFields().length} fallback={<div class="empty small">Choose at least one measurement first.</div>}>
        <div {...sx('measure-form', styles.measureForm)}>
          <For each={formFields()} keyed={(f) => f.key}>
            {(field) =>
              // The row keeps this key for its lifetime. Its label and unit can still change.
              untrack(() => field().key) === 'bpSys' ? (
                <div class="measure-field measure-bp" role="group" aria-label="Blood pressure">
                  <span>Blood pressure</span>
                  <span class="measure-input">
                    <NumberField
                      nullable
                      decimal={false}
                      value={values().bpSys}
                      aria-label="Systolic"
                      placeholder="120"
                      onChange={(value) => setValues((v) => ({ ...v, bpSys: value }))}
                    />
                    <span class="bp-slash" aria-hidden="true">
                      /
                    </span>
                    <NumberField
                      nullable
                      decimal={false}
                      value={values().bpDia}
                      aria-label="Diastolic"
                      placeholder="80"
                      onChange={(value) => setValues((v) => ({ ...v, bpDia: value }))}
                    />
                    <i>mmHg</i>
                  </span>
                </div>
              ) : (
                <label class="measure-field">
                  <span>{field().label}</span>
                  <span class="measure-input">
                    <NumberField
                      nullable
                      decimal={!field().kind || field().kind === 'percent'}
                      value={values()[field().key]}
                      onChange={(value) => setValues((v) => ({ ...v, [field().key]: value }))}
                    />
                    <i>{fieldUnit(field(), lengths())}</i>
                  </span>
                </label>
              )
            }
          </For>
        </div>
      </Show>
      <textarea
        class="input measure-note"
        rows={2}
        maxlength={MEASUREMENT_NOTE_MAX}
        value={note()}
        aria-label="Note"
        placeholder="A note for this check-in (optional), like “after the holidays”."
        onInput={(e) => setNote(e.currentTarget.value)}
      />
      <div style={{ height: '14px' }} />
      <Button variant="primary" onClick={save} disabled={!fields().length && !note().trim()}>
        Save
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}

export function measurementLogSheet(sourceDate: string | null = null) {
  return openSolidSheet((close) => <MeasurementLog sourceDate={sourceDate} close={close} />)
}
