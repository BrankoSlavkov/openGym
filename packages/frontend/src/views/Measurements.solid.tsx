/** @jsxImportSource @solidjs/web */
import { createMemo, createSignal, For, lazy, Loading, Show, untrack } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { nav } from '../lib/nav.ts'
import { fmtDate, fmtNum } from '../lib/format.ts'
import {
  BP_KEY,
  MEASUREMENT_FIELDS,
  bpOf,
  bpSeries,
  bpText,
  enabledMeasurementFields,
  latestMeasurement,
  lengthUnitOf,
  measurementSeries,
} from '../lib/measurements.ts'
import type { MeasurementEntry } from '../lib/domain-types.ts'
import LineChart from '../components/LineChart.solid.tsx'
import { loadCheckinReminderRow } from '../shell/react-parts.ts'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import Icon from '../components/Icon.solid.tsx'
import { Button, Segmented, SelectRow } from '../components/ui.solid.ts'
import { confirmSheet } from '../components/sheets/ConfirmSheet.solid.tsx'
import { manageMeasurementsSheet } from './measurements/ManageMeasurements.solid.tsx'
import { measurementLogSheet } from './measurements/MeasurementLog.solid.tsx'
import MeasurementHistoryRow from './measurements/MeasurementHistoryRow.solid.tsx'
import { fieldUnit, sameMeasurementState, toast, update, withUnit } from './measurements/measurement-view.ts'

// Also used by Progress Photos and Settings. Keep the React reminder out of the initial load.
const CheckinReminder = lazy(async () => {
  const component = await loadCheckinReminderRow()
  return { default: () => <ReactIsland component={component} /> }
})

export default function Measurements() {
  const S = useStore.select((s) => s.S, sameMeasurementState)
  const measurements = useStore.select((s) => s.S.measurements)
  const lengths = createMemo(() => lengthUnitOf(S()))
  const [range, setRange] = createSignal(90)
  const enabled = createMemo(() => enabledMeasurementFields(S()))
  const available = createMemo(() => {
    const state = S()
    const out = [...enabled()]
    for (const field of MEASUREMENT_FIELDS) {
      if (latestMeasurement(state, field.key) && !out.some((f) => f.key === field.key)) out.push(field)
    }
    // Systolic and diastolic chart as one: blood pressure, both lines (#313). The pulse stays its own.
    const sys = out.findIndex((f) => f.key === 'bpSys' || f.key === 'bpDia')
    if (sys >= 0) out.splice(sys, 0, { key: BP_KEY, label: 'Blood pressure', group: 'Health', kind: 'mmHg' })
    for (let i = out.length - 1; i >= 0; i--) {
      const key = out[i]?.key
      if (key === 'bpSys' || key === 'bpDia') out.splice(i, 1)
    }
    for (const custom of state.customMeasurements || []) {
      const key = 'other:' + custom.id
      if (latestMeasurement(state, key) && !out.some((f) => f.key === key))
        out.push({ key, label: custom.name, unit: custom.unit, custom: true, group: 'Other' })
    }
    return out
  })
  const fallback = createMemo(() => available().find((f) => f.key === 'waist')?.key || available()[0]?.key || null)
  const [selected, setSelected] = createSignal(untrack(fallback))
  const key = createMemo(() => (available().some((f) => f.key === selected()) ? selected() : fallback()))
  const field = createMemo(() => available().find((f) => f.key === key()))
  const isBp = () => key() === BP_KEY
  const unit = createMemo(() => (isBp() ? 'mmHg' : fieldUnit(field(), lengths())))
  const options = createMemo(() => available().map((f) => ({ value: f.key, label: f.label })))
  const chart = createMemo(() => {
    const selected = key()
    const state = S()
    const days = range()
    if (selected === BP_KEY) {
      const { sys, dia } = bpSeries(state, days)
      return {
        points: sys,
        h: 170,
        unit: unit(),
        series: [
          { points: sys, color: 'var(--red)' },
          { points: dia, color: 'var(--blue)' },
        ],
      }
    }
    return {
      points: selected ? measurementSeries(state, selected, days) : [],
      h: 170,
      unit: unit(),
      color: 'var(--teal)',
    }
  })
  const all = createMemo(() => {
    const selected = key()
    return selected ? measurementSeries(S(), selected === BP_KEY ? 'bpSys' : selected) : []
  })
  const latest = () => all().at(-1)
  const delta = createMemo(() => {
    const [previous, current] = all().slice(-2)
    return !isBp() && previous && current ? Math.round((current.y - previous.y) * 10) / 10 : 0
  })
  const latestBp = createMemo(() => {
    const day = isBp() ? latest()?.d : undefined
    return day ? bpOf(measurements().find((e) => e.d === day)) : null
  })
  const latestText = (value: number) => {
    const bp = latestBp()
    return bp ? bpText(bp) : fmtNum(value)
  }
  const recent = createMemo(() => [...measurements()].reverse())

  const remove = (entry: MeasurementEntry) =>
    confirmSheet({
      title: 'Delete measurements?',
      message: `Deletes the measurements logged on ${fmtDate(entry.d, true)}.`,
      confirmText: 'Delete',
      danger: true,
      onConfirm: () => {
        update((state) => {
          state.measurements = state.measurements.filter((e) => e.d !== entry.d)
        })
        toast('Measurements deleted')
      },
    })

  return (
    <div class="narrow">
      <div class="hdr">
        <button class="iconbtn" data-back="/stats" onClick={() => nav('/stats')} aria-label="Stats">
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, 'margin-inline-start': '12px' }}>
          <h1>Body measurements</h1>
          <div class="sub">{'Circumference & composition'}</div>
        </div>
        <button class="iconbtn" onClick={() => manageMeasurementsSheet()} aria-label="Choose measurements">
          <Icon name="gear" />
        </button>
      </div>

      <div class="card">
        <div class="row between" style={{ 'margin-bottom': '10px' }}>
          <div>
            <div class="muted small">{field()?.label ?? 'Body measurements'}</div>
            <div class="big" style={{ 'margin-top': '3px' }}>
              <Show when={latest()} fallback="–">
                {(point) => (
                  <>
                    {latestText(point().y)}{' '}
                    <span class="muted" style={{ 'font-size': 'var(--fs-callout)' }}>
                      {unit()}
                    </span>
                  </>
                )}
              </Show>
            </div>
            <Show when={latestBp()?.pulse != null}>
              <div class="small" style={{ 'margin-top': '3px', color: 'var(--label-2)' }}>
                {`Pulse ${latestBp()?.pulse} bpm`}
              </div>
            </Show>
            <Show when={delta() !== 0}>
              <div class="small" style={{ 'margin-top': '3px', color: 'var(--label-2)' }}>
                {delta() > 0 ? '+' : ''}
                {withUnit(delta(), unit())} since previous
              </div>
            </Show>
          </div>
          <Button size="sm" icon="plus" onClick={() => measurementLogSheet()}>
            Log
          </Button>
        </div>
        <Show when={available().length > 0}>
          <div class="sect-b measure-select">
            <SelectRow
              title="Measurement"
              sheetTitle="Choose measurement"
              value={key()}
              onChange={setSelected}
              options={options()}
            />
          </div>
        </Show>
        <Segmented
          class="seg-range"
          value={range()}
          onChange={setRange}
          options={[
            { value: 30, label: '1M' },
            { value: 90, label: '3M' },
            { value: 365, label: '1Y' },
            { value: 0, label: 'All' },
          ]}
        />
        <div class="chart">
          <LineChart {...chart()} />
        </div>
        <Show when={isBp()}>
          <div class="cal-legend" style={{ 'justify-content': 'center' }}>
            <span>
              <i style={{ background: 'var(--red)' }} />
              Systolic
            </span>
            <span>
              <i style={{ background: 'var(--blue)' }} />
              Diastolic
            </span>
          </div>
        </Show>
      </div>

      {/* Check-in reminders: how often, bundled into one notification. */}
      <div class="sect-b" style={{ 'margin-bottom': '14px' }}>
        <Loading>
          <CheckinReminder />
        </Loading>
      </div>

      <Show when={!available().length}>
        <div class="card">
          <div class="muted small">Choose the measurements you want to track, then log your first check-in.</div>
          <div style={{ height: '10px' }} />
          <Button onClick={() => manageMeasurementsSheet()}>Choose measurements</Button>
        </div>
      </Show>

      <div class="row between" style={{ margin: '18px 2px 10px' }}>
        <h4 class="sec" style={{ margin: 0 }}>
          Measurement history
        </h4>
        <Button size="sm" variant="ghost" icon="gear" onClick={() => manageMeasurementsSheet()}>
          Fields
        </Button>
      </div>
      <Show when={recent().length} fallback={<div class="empty small">No measurements yet</div>}>
        <div class="list">
          <For each={recent()} keyed={(entry) => entry.d}>
            {(entry) => (
              <MeasurementHistoryRow entry={entry()} fields={enabled()} lengths={lengths()} onRemove={remove} />
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}
