/** @jsxImportSource @solidjs/web */
// Strength scores (Tools): DOTS, Wilks and IPF GL from your total and body weight.
import { createMemo, createSignal, For, untrack, type Accessor } from 'solid-js'
import { fmtNum } from '../../lib/format.ts'
import { dots, wilks, ipfGl } from '../../lib/calculators.ts'
import { sexOf } from '../../lib/strength-level.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Stepper } from '../../components/ui.solid.ts'
import { componentStyles } from '../Tools.styles.ts'
import SexPicker from './SexPicker.solid.tsx'
import { totalFromLog, type Sex, type WeightUnit } from './tools-model.ts'
import type { AppState } from '../../lib/domain-types.ts'
import type { FormulaChoice } from '../../lib/onerm.ts'

export default function ScoresCard(props: {
  S: Accessor<AppState>
  log: Accessor<AppState>
  unit: WeightUnit
  toKg: (v: number) => number
  bwNow: number | null
  formula: FormulaChoice
}) {
  const fromLog = createMemo(() => totalFromLog(props.log(), props.formula))
  const [total, setTotal] = createSignal<number | null>(null)
  const [bw, setBw] = createSignal<number | null>(null)
  const [sex, setSex] = createSignal<Sex>(untrack(() => sexOf(props.S()) || 'male'))
  const tot = () => total() ?? fromLog() ?? 0
  const body = () => bw() ?? props.bwNow ?? 0
  const scores = createMemo(() => {
    const kgT = props.toKg(tot()),
      kgB = props.toKg(body())
    return [
      { id: 'dots', label: 'DOTS', v: dots(kgT, kgB, sex()) },
      { id: 'wilks', label: 'Wilks', v: wilks(kgT, kgB, sex()) },
      { id: 'gl', label: 'IPF GL', v: ipfGl(kgT, kgB, sex()) },
    ]
  })
  return (
    <section class="card tools-card" aria-labelledby="tools-scores">
      <h2 id="tools-scores" {...sx('tools-h', componentStyles.toolsH)}>
        <Icon name="trophy" />
        Strength scores
      </h2>
      <div class="row cfgrow" style={{ 'margin-bottom': '8px' }}>
        <Stepper
          label={`Total (${props.unit})`}
          value={tot()}
          step={props.unit === 'lb' ? 5 : 2.5}
          onChange={(v) => setTotal(v)}
        />
        <Stepper label={`Body weight (${props.unit})`} value={body()} step={0.5} onChange={(v) => setBw(v)} />
      </div>
      <SexPicker value={sex()} onChange={(v) => setSex(v)} />
      <div class="small dim" style={{ margin: '6px 0 10px' }}>
        {fromLog() != null && total() == null
          ? 'Squat, bench and deadlift from your best estimated 1RMs.'
          : 'Your squat, bench and deadlift added up.'}
      </div>
      <div class="tiles tools-tiles">
        <For each={scores()} keyed={(s) => s.id}>
          {(s) => (
            <div class="tile">
              <div class="l">{s().label}</div>
              <div class="v v-sm">{s().v == null ? '–' : fmtNum(Math.round((s().v ?? 0) * 10) / 10)}</div>
            </div>
          )}
        </For>
      </div>
    </section>
  )
}
