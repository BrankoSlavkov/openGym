/** @jsxImportSource @solidjs/web */
// One week in the weigh-ins sheet: its mean and how far that moved from the week before, then its
// weigh-ins. A day with several (#859) lists them all with their times, under the day's value
// (migration-plan.md, B2; was in WeighInsSheet.tsx).
import { For, Show } from 'solid-js'
import { bwDeltaTone } from '../../../lib/bw-summary.ts'
import type { BodyweightDay, WeightUnit } from '../../../lib/domain-types.ts'
import { fmtDate, fmtNum } from '../../../lib/format.ts'
import type { weeklyWeights } from '../../../lib/bodyweight.ts'
import { readingsOf } from '../../../lib/weigh-ins.ts'
import { useStore } from '../../../store/useStore.ts'
import Icon from '../../Icon.solid.tsx'
import WeighInRow from '../WeighInRow.solid.tsx'

type Week = ReturnType<typeof weeklyWeights>[number]

// The line over a day with several weigh-ins: which one the day's value is.
const dailyLabel = (mode: string, w: string) =>
  mode === 'avg' ? `Day average ${w}` : mode === 'last' ? `Last value ${w}` : `Morning value ${w}`

function DayRows(props: { b: BodyweightDay; unit: WeightUnit; mode: string }) {
  const rs = () => readingsOf(props.b)
  return (
    <Show
      when={rs().length > 1}
      fallback={<For each={rs()}>{(r) => <WeighInRow d={props.b.d} r={r} unit={props.unit} confirm />}</For>}
    >
      <div data-day={props.b.d}>
        <div class="row between bw-day">
          <span class="small muted">{fmtDate(props.b.d, true)}</span>
          <span class="small dim">{dailyLabel(props.mode, fmtNum(props.b.w) + ' ' + props.unit)}</span>
        </div>
        <For each={rs()}>{(r) => <WeighInRow d={props.b.d} r={r} unit={props.unit} confirm dayShown={false} />}</For>
      </div>
    </Show>
  )
}

export default function WeekGroup(props: { w: Week; unit: WeightUnit; mode: string }) {
  const targetW = useStore.select((s) => s.S.targetW)
  // Only a change the display can show: at one decimal, 0.02 kg is "0", and an arrow over a
  // zero says something moved when, as far as the screen goes, nothing did.
  const moved = () => props.w.delta != null && fmtNum(Math.abs(props.w.delta)) !== fmtNum(0)
  return (
    <div data-week={props.w.key}>
      <div class="row between" style={{ margin: '16px 2px 4px', gap: '8px' }}>
        <span class="small" style={{ 'font-weight': '600' }}>
          {`Week of ${fmtDate(props.w.key)}`}
        </span>
        <span class="small row" style={{ gap: '8px' }}>
          <Show when={moved()}>
            <span
              class="row"
              style={{
                gap: '2px',
                'font-weight': '500',
                color: bwDeltaTone(props.w.delta, props.w.avg, targetW()),
              }}
            >
              <Icon
                name={(props.w.delta ?? 0) > 0 ? 'arrowUp' : 'arrowDown'}
                style={{ 'font-size': 'var(--fs-caption)' }}
              />
              {fmtNum(Math.abs(props.w.delta ?? 0))}
            </span>
          </Show>
          <span class="muted" style={{ 'white-space': 'nowrap' }}>
            {`Average ${fmtNum(props.w.avg) + ' ' + props.unit}`}
          </span>
        </span>
      </div>
      <div class="list" style={{ gap: '0' }}>
        <For each={props.w.entries}>{(b) => <DayRows b={b} unit={props.unit} mode={props.mode} />}</For>
      </div>
    </div>
  )
}
