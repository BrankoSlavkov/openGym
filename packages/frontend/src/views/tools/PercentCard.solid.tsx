/** @jsxImportSource @solidjs/web */
// % of your 1RM (Tools): the load at each percentage, rounded to what the plates load.
import { createMemo, For, type Accessor } from 'solid-js'
import { fmtNum } from '../../lib/format.ts'
import { percentTable } from '../../lib/calculators.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Stepper } from '../../components/ui.solid.ts'
import { componentStyles } from '../Tools.styles.ts'
import { createLift } from './create-lift.solid.ts'
import LiftChips from './LiftChips.solid.tsx'
import { repsAbout, type LiftOption, type WeightUnit } from './tools-model.ts'
import type { AppState } from '../../lib/domain-types.ts'
import type { FormulaChoice } from '../../lib/onerm.ts'

export default function PercentCard(props: {
  S: Accessor<AppState>
  log: Accessor<AppState>
  lifts: Accessor<LiftOption[]>
  unit: WeightUnit
  formula: FormulaChoice
}) {
  const L = createLift(
    () => props.S(),
    () => props.log(),
    () => props.lifts(),
  )
  const rows = createMemo(() => percentTable(L.oneRm(), { grid: L.grid(), formula: props.formula }))
  return (
    <section class="card tools-card" aria-labelledby="tools-pct">
      <h2 id="tools-pct" {...sx('tools-h', componentStyles.toolsH)}>
        <Icon name="calculator" />% of your 1RM
      </h2>
      <LiftChips lifts={props.lifts()} value={L.id()} onPick={L.pick} onOther={L.other} />
      <div class="row cfgrow" style={{ 'margin-bottom': '6px' }}>
        <Stepper
          label={`1RM (${props.unit})`}
          value={Math.round(L.oneRm() * 10) / 10}
          step={props.unit === 'lb' ? 5 : 2.5}
          onChange={L.setOneRm}
        />
      </div>
      <div class="small dim" style={{ 'margin-bottom': '8px' }}>
        {L.best() && !L.typed()
          ? `Your best estimate, from ${fmtNum(L.best()?.w ?? 0) + ' ' + props.unit} × ${L.best()?.r}.`
          : 'Rounded down to what your plates can load.'}
      </div>
      <table class="reptable tools-table">
        <thead>
          <tr>
            <th scope="col">%</th>
            <th scope="col">Load</th>
            <th scope="col">About</th>
          </tr>
        </thead>
        <tbody>
          <For each={rows()} keyed={(r) => r.pct}>
            {(r) => (
              <tr>
                <th scope="row">{r().pct}%</th>
                <td>
                  <b>
                    {fmtNum(r().w)} {props.unit}
                  </b>
                </td>
                <td class="dim">{repsAbout(r().reps)}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </section>
  )
}
