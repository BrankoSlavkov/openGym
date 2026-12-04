/** @jsxImportSource @solidjs/web */
// One muscle on the Muscles card's Sets view: its sets against the target range, the plan as a tick.
import { Show } from 'solid-js'
import { styles } from '../Stats.styles.ts'
import { sx } from '../../solid/sx.ts'
import { fmtNum } from '../../lib/format.ts'
import { MUSCLE_NAME } from '../../lib/muscles.ts'
import { BarRow } from '../../components/StatBars.solid.tsx'
import { rowLabel, rowStatus } from './muscle-sets-model.ts'
import type { MuscleRow } from './muscles.ts'

export default function MuscleSetRow(props: { row: MuscleRow; top: number; on: boolean }) {
  return (
    <BarRow
      data-muscle-volume={props.row.m}
      class={props.on ? 'on' : ''}
      label={MUSCLE_NAME[props.row.m]}
      tone={rowStatus(props.row) || 'neutral'}
      fill={props.row.v / props.top}
      band={props.row.range ? [props.row.range[0] / props.top, props.row.range[1] / props.top] : null}
      tick={props.row.plan != null && props.row.plan > 0 ? props.row.plan / props.top : null}
      value={
        <>
          <b>{fmtNum(props.row.v)}</b>
          <Show when={props.row.range}>
            {(range) => (
              <span {...sx('sbar-of', styles.sbarOf)}>
                {' '}
                / {range()[0]}–{range()[1]}
              </span>
            )}
          </Show>
        </>
      }
      ariaLabel={rowLabel(props.row)}
    />
  )
}
