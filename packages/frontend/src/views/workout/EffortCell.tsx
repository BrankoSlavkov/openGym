/** @jsxImportSource @solidjs/web */
// The effort cell, in Solid. It is a single button, not a stepper: it shows the rating in the
// profile's scale, tinted by how close to failure it was, and opens the picker on tap, to set a
// rating or change one. With the +/- buttons switched off (Workout controls) a logged rating is just
// the tinted value, which still opens the picker. Picking a rating also ticks the set (set-cells.ts
// pickEffort).
import { Show } from 'solid-js'
import type { SetRow } from '../../lib/domain-types.ts'
import { stepEffort } from '../../lib/history.ts'
import { fmtNum } from '../../lib/format.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { effortPickerSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import Icon from '../../components/Icon.solid.tsx'
import type { EffortCol } from './set-columns.ts'
import { effortTint, pickEffort, tintStyle } from './set-cells.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function EffortCell(props: { ctx: BlockCtx; s: SetRow; i: number; col: EffortCol }) {
  const v = () => props.s[props.col.f] ?? null
  const say = (label: string) => props.ctx.inSet(props.s, props.i, label)
  const open = () => effortPickerSheet(props.col.eff, v(), pickEffort(props.ctx, props.i, props.col))
  const step = (dir: number) => props.ctx.onField(props.i, props.col.f, stepEffort(props.col.eff, v(), dir))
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

/** A logged rating, tinted, between − and + (shared with SideEffortCell.solid.tsx). */
export function EffortStepper(props: {
  value: number
  color: string | null
  hd: string
  steppers: boolean
  say: (label: string) => string
  open: () => void
  step: (dir: number) => void
}) {
  return (
    <div
      class={'stp effcell-stp' + (props.steppers ? '' : ' plain')}
      style={props.color ? tintStyle(props.color) : undefined}
    >
      <Show when={props.steppers}>
        <button aria-label={props.say(nameIn(props.hd, 'Decrease'))} onClick={() => props.step(-1)}>
          <Icon name="minus" />
        </button>
      </Show>
      <button class="val" aria-label={props.say(props.hd)} onClick={() => props.open()}>
        {fmtNum(props.value)}
      </button>
      <Show when={props.steppers}>
        <button aria-label={props.say(nameIn(props.hd, 'Increase'))} onClick={() => props.step(1)}>
          <Icon name="plus" />
        </button>
      </Show>
    </div>
  )
}
