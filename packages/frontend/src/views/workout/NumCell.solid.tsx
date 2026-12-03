/** @jsxImportSource @solidjs/web */
// A set row's number cell, in Solid (NumCell.tsx is the React one): a typed number between − and +.
// The stepping is set-cells.ts bumpCell.
import { Show } from 'solid-js'
import type { SetRow } from '../../lib/domain-types.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import Icon from '../../components/Icon.solid.tsx'
import { NumberField } from '../../components/ui.solid.ts'
import { type NumCol, viewOf, valueOf } from './set-columns.ts'
import { bumpCell } from './set-cells.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function NumCell(props: { ctx: BlockCtx; s: SetRow; i: number; col: NumCol; cls: string }) {
  const say = (label: string) => props.ctx.inSet(props.s, props.i, label)
  const bump = (dir: number) => bumpCell(props.ctx, props.s, props.i, props.col, dir)
  const set = (v: number | null) => props.ctx.onField(props.i, props.col.f, props.col.store ? props.col.store(v) : v)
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
          // An optional column hands on null when emptied; `set` takes null either way.
          nullable={!!props.col.opt as true}
          value={viewOf(props.col, valueOf(props.col, props.s)) ?? ''}
          aria-label={say(props.col.hd)}
          onChange={set}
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
