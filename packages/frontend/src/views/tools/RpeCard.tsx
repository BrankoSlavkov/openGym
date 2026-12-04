/** @jsxImportSource @solidjs/web */
// Load for reps at an RPE (Tools), from the RTS chart.
import { createMemo, createSignal, type Accessor } from 'solid-js'
import { fmtNum } from '../../lib/format.ts'
import { rpeLoad } from '../../lib/calculators.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Stepper } from '../../components/ui.solid.ts'
import { componentStyles, styles } from '../Tools.styles.ts'
import { createLift } from './create-lift.solid.ts'
import LiftChips from './LiftChips.solid.tsx'
import type { LiftOption, WeightUnit } from './tools-model.ts'
import type { AppState } from '../../lib/domain-types.ts'

export default function RpeCard(props: {
  S: Accessor<AppState>
  log: Accessor<AppState>
  lifts: Accessor<LiftOption[]>
  unit: WeightUnit
}) {
  const L = createLift(
    () => props.S(),
    () => props.log(),
    () => props.lifts(),
  )
  const [reps, setReps] = createSignal(5)
  const [rpe, setRpe] = createSignal(8)
  const res = createMemo(() => rpeLoad(L.oneRm(), reps(), rpe(), L.grid()))
  return (
    <section class="card tools-card" aria-labelledby="tools-rpe">
      <h2 id="tools-rpe" {...sx('tools-h', componentStyles.toolsH)}>
        <Icon name="gauge" />
        Load for reps at an RPE
      </h2>
      <LiftChips lifts={props.lifts()} value={L.id()} onPick={L.pick} onOther={L.other} />
      <div class="row cfgrow" style={{ 'margin-bottom': '8px' }}>
        <Stepper
          label={`1RM (${props.unit})`}
          value={Math.round(L.oneRm() * 10) / 10}
          step={props.unit === 'lb' ? 5 : 2.5}
          onChange={L.setOneRm}
        />
        <Stepper label="Reps" value={reps()} step={1} min={1} max={12} decimal={false} onChange={setReps} />
        <Stepper label="RPE" value={rpe()} step={0.5} min={6} max={10} onChange={setRpe} />
      </div>
      <div {...sx('tools-result', styles.toolsResult)} aria-live="polite">
        <span {...sx('tools-big', styles.toolsBig)}>{res() ? fmtNum(res()?.w ?? 0) + ' ' + props.unit : '–'}</span>
        <span class="small dim">
          {res()
            ? `${fmtNum(res()?.pct ?? 0)}% of your 1RM (RTS chart)`
            : 'Off the chart. Try fewer reps or a higher RPE.'}
        </span>
      </div>
    </section>
  )
}
