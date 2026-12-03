/** @jsxImportSource @solidjs/web */
// One side's weight or reps stepper of a per-side row, in Solid (SideCell.tsx is the React one): the
// row cell's markup bound to one side, stepped by set-cells.ts bumpSide.
import { Show } from 'solid-js'
import type { SetRow, SetSide } from '../../lib/domain-types.ts'
import type { Side } from '../workout-block-types.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import Icon from '../../components/Icon.solid.tsx'
import { NumberField } from '../../components/ui.solid.ts'
import { type NumCol, sideNum } from './set-columns.ts'
import { bumpSide } from './set-cells.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function SideCell(props: {
  ctx: BlockCtx
  s: SetRow
  sd: SetSide
  i: number
  side: Side
  col: NumCol
  cls: string
}) {
  const say = (label: string) => props.ctx.inSet(props.s, props.i, label, props.side)
  const bump = (dir: number) => bumpSide(props.ctx, props.i, props.side, props.col, dir)
  return (
    <div
      class={'stp ' + props.cls + (props.ctx.wc.steppers ? '' : ' plain')}
      role="group"
      aria-label={say(props.col.hd)}
    >
      <Show when={props.ctx.wc.steppers}>
        <button aria-label={say(nameIn(props.col.hd, 'Decrease'))} onClick={() => bump(-1)}>
          <Icon name="minus" />
        </button>
      </Show>
      <span class="val">
        <NumberField
          decimal={props.col.dec}
          value={sideNum(props.sd, props.col.f) ?? ''}
          aria-label={say(props.col.hd)}
          onChange={(v) => props.ctx.setSide(props.i, props.side, props.col.f, v)}
        />
      </span>
      <Show when={props.ctx.wc.steppers}>
        <button aria-label={say(nameIn(props.col.hd, 'Increase'))} onClick={() => bump(1)}>
          <Icon name="plus" />
        </button>
      </Show>
    </div>
  )
}
