/** @jsxImportSource @solidjs/web */
import { createMemo, For, Show } from 'solid-js'
import Icon from '../../components/Icon.solid.tsx'
import { nameIn } from '../../lib/a11y-name.ts'
import type { LengthUnit, MeasurementEntry } from '../../lib/domain-types.ts'
import { fmtDate } from '../../lib/format.ts'
import { MEASUREMENT_KEYS, bpOf, bpText, type MeasurementField } from '../../lib/measurements.ts'
import { sx } from '../../solid/sx.ts'
import { componentStyles } from '../Measurements.styles.ts'
import { measurementLogSheet } from './MeasurementLog.solid.tsx'
import { fieldUnit, shownValue, withUnit } from './measurement-view.ts'

export default function MeasurementHistoryRow(props: {
  entry: MeasurementEntry
  fields: MeasurementField[]
  lengths: LengthUnit
  onRemove: (entry: MeasurementEntry) => void
}) {
  const date = () => fmtDate(props.entry.d, true)
  // Blood pressure is one reading, though two numbers (#313).
  const count = createMemo(
    () =>
      MEASUREMENT_KEYS.filter((k) => k !== 'bpDia' && props.entry[k] != null).length +
      (props.entry.other || []).filter((o) => o.value != null).length,
  )
  const bp = createMemo(() => bpOf(props.entry))
  const preview = createMemo(() =>
    props.fields
      .filter((f) => !f.pair)
      .map((field) => ({ field, value: shownValue(props.entry, field, props.lengths) }))
      .filter((x): x is { field: MeasurementField; value: number } => x.value != null)
      .slice(0, bp() ? 2 : 3),
  )
  return (
    <div class="card measure-history">
      <div class="row between">
        <div>
          <b>{date()}</b>
          <div class="small dim" style={{ 'margin-top': '2px' }}>
            {count() === 1 ? `${count()} measurement` : `${count()} measurements`}
          </div>
        </div>
        <div class="row" style={{ gap: '4px' }}>
          <button
            class="iconbtn"
            onClick={() => measurementLogSheet(props.entry.d)}
            aria-label={nameIn(date(), 'Edit')}
          >
            <Icon name="pencil" />
          </button>
          <button
            class="iconbtn"
            style={{ color: 'var(--red)' }}
            onClick={() => props.onRemove(props.entry)}
            aria-label={nameIn(date(), 'Delete')}
          >
            <Icon name="trash" />
          </button>
        </div>
      </div>
      <Show when={preview().length > 0 || bp()}>
        <div {...sx('measure-preview', componentStyles.measurePreview)}>
          <Show when={bpText(bp())}>
            {(text) => (
              <span>
                Blood pressure <b>{text()}</b>
              </span>
            )}
          </Show>
          <Show when={bp()?.pulse != null}>
            <span>
              Pulse <b>{bp()?.pulse}</b>
            </span>
          </Show>
          <For each={preview()} keyed={(item) => item.field.key}>
            {(item) => (
              <span>
                {item().field.label} <b>{withUnit(item().value, fieldUnit(item().field, props.lengths))}</b>
              </span>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.entry.note}>{(note) => <div class="measure-note-line">{note()}</div>}</Show>
    </div>
  )
}
