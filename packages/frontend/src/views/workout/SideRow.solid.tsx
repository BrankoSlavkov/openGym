/** @jsxImportSource @solidjs/web */
// One side's row of a per-side set, in Solid (SideRow.tsx is the React one): the L or R badge, the
// same weight/reps/effort controls as a straight row but bound to that side, and the side's own tick.
import { Show } from 'solid-js'
import type { SetRow, SetSide } from '../../lib/domain-types.ts'
import type { Side } from '../workout-block-types.ts'
import { Check } from '../../components/ui.solid.ts'
import SideEffortCell from './SideEffortCell.solid.tsx'
import SideCell from './SideCell.solid.tsx'
import type { NumCol, EffortCol } from './set-columns.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function SideRow(props: {
  ctx: BlockCtx
  s: SetRow
  i: number
  side: Side
  col1: NumCol
  col2: NumCol | null
  col3: NumCol | EffortCol | null
}) {
  const sd = (): SetSide => (props.s.sides && props.s.sides[props.side]) || { w: 0, r: 0, done: false }
  const effort = () => (props.col3 && 'eff' in props.col3 ? props.col3 : null)
  return (
    <div class={'setrow side' + (sd().done ? ' done' : '') + (props.col3 ? ' eff3' : '')}>
      <span class="sidetag" aria-hidden="true">
        {props.side === 'L' ? 'L' : 'R'}
      </span>
      <SideCell ctx={props.ctx} s={props.s} sd={sd()} i={props.i} side={props.side} col={props.col1} cls="w" />
      <Show when={props.col2}>
        {(col2) => (
          <SideCell ctx={props.ctx} s={props.s} sd={sd()} i={props.i} side={props.side} col={col2()} cls="r" />
        )}
      </Show>
      <Show when={effort()}>
        {(col3) => <SideEffortCell ctx={props.ctx} s={props.s} sd={sd()} i={props.i} side={props.side} col={col3()} />}
      </Show>
      <Check
        checked={!!sd().done}
        label={props.ctx.doneSay(props.s, props.i, props.side)}
        onChange={() => props.ctx.onToggleSide(props.i, props.side)}
      />
    </div>
  )
}
