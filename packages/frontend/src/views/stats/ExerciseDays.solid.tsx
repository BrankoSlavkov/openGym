/** @jsxImportSource @solidjs/web */
// The table under the chart: one row a day, its top set, effort as a small tag beside it
// instead of "(RIR 3)" after every set (it wrapped on every row). The whole session is a tap
// away in the exercise's history sheet.
import { For, Show } from 'solid-js'
import { styles } from '../Stats.styles.ts'
import { sx } from '../../solid/sx.ts'
import { tappable } from '../../solid/tappable.ts'
import { setLabel } from '../../lib/history.ts'
import { fmtNum, fmtDate } from '../../lib/format.ts'
import { toScale, rirOf } from '../../lib/effort.ts'
import { exerciseHistorySheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { withoutEffort } from './exercise-progress-model.ts'
import type { ExerciseProgress } from './create-exercise-progress.solid.ts'

export default function ExerciseDays(props: { x: ExerciseProgress; effortOn: boolean }) {
  const id = () => props.x.curEx() ?? ''
  return (
    <div {...sx('ex-days', styles.exDays)} data-ex-days="true">
      <For each={props.x.ex().recent} keyed={false}>
        {(p) => {
          const rir = () => {
            const top = p().top
            return top && props.effortOn ? rirOf(top) : null
          }
          const label = () => {
            const top = p().top
            return top ? setLabel(id(), withoutEffort(top), p().target, props.x.ex().speedUnit) : ''
          }
          return (
            <div class="ex-day" {...tappable(() => exerciseHistorySheet(id()))}>
              <span {...sx('ex-day-d', styles.exDayD)}>{fmtDate(p().d, true)}</span>
              <span {...sx('ex-day-s', styles.exDayS)}>{label()}</span>
              <span {...sx('ex-day-e', styles.exDayE)}>
                <Show when={rir() != null}>
                  <span
                    {...sx('ex-eff', styles.exEff)}
                    style={{ '--m': String(1 - Math.min(4, Math.max(0, rir() ?? 0)) / 4) }}
                  >
                    {props.x.hd()} {fmtNum(toScale(props.x.kind(), rir()) ?? 0)}
                  </span>
                </Show>
              </span>
            </div>
          )
        }}
      </For>
    </div>
  )
}
