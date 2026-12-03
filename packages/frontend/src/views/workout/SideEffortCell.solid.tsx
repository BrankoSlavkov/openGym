/** @jsxImportSource @solidjs/web */
// The effort picker of one side of a per-side row, in Solid (SideEffortCell.tsx is the React one),
// as EffortCell.solid.tsx is for a row. Picking a rating ticks that side (set-cells.ts pickSideEffort).
import { Show } from 'solid-js'
import type { SetRow, SetSide } from '../../lib/domain-types.ts'
import type { Side } from '../workout-block-types.ts'
import { stepEffort } from '../../lib/history.ts'
import { effortPickerSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import type { EffortCol } from './set-columns.ts'
import { effortTint, pickSideEffort } from './set-cells.ts'
import { EffortStepper } from './EffortCell.solid.tsx'
import type { BlockCtx } from './block-ctx.ts'

export default function SideEffortCell(props: {
  ctx: BlockCtx
  s: SetRow
  sd: SetSide
  i: number
  side: Side
  col: EffortCol
}) {
  const v = () => props.sd[props.col.f] ?? null
  const say = (label: string) => props.ctx.inSet(props.s, props.i, label, props.side)
  const open = () => effortPickerSheet(props.col.eff, v(), pickSideEffort(props.ctx, props.i, props.side, props.col))
  const step = (dir: number) => props.ctx.setSide(props.i, props.side, props.col.f, stepEffort(props.col.eff, v(), dir))
  return (
    <Show
      when={v() != null}
      fallback={
        <button class="effcell is-empty" aria-label={say(props.col.hd)} onClick={open}>
          {props.col.hd}
        </button>
      }
    >
      <EffortStepper
        value={v() ?? 0}
        color={effortTint(props.col.eff, v())}
        hd={props.col.hd}
        steppers={!!props.ctx.wc.steppers}
        say={say}
        open={open}
        step={step}
      />
    </Show>
  )
}
