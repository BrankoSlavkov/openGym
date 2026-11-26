/** @jsxImportSource @solidjs/web */
// A routine in the day sheet: tap to plan it for the day. Its line is its exercise count, or the day
// it is already pinned to; a check marks what the day has planned (migration-plan.md, B2).
import { Show } from 'solid-js'
import type { Routine } from '../../../lib/domain-types.ts'
import { exCount, fmtDate } from '../../../lib/format.ts'
import { glyphOf } from '../../../lib/glyphs.ts'
import { tappable } from '../../../solid/tappable.ts'
import Icon from '../../Icon.solid.tsx'

export interface RoutineRowProps {
  r: Routine
  iso: string
  pinnedOn: string | undefined
  on: boolean
  onPick: (id: string) => void
}

export default function RoutineRow(props: RoutineRowProps) {
  return (
    <div class="item" {...tappable(() => props.onPick(props.r.id))}>
      <span class="lrow-i">
        <Icon name={glyphOf(props.r.emoji)} />
      </span>
      <div class="grow">
        <div class="tt">{props.r.name}</div>
        <div class="ss">
          {props.pinnedOn && props.pinnedOn !== props.iso ? fmtDate(props.pinnedOn, true) : exCount(props.r.ex.length)}
        </div>
      </div>
      <Show when={props.on}>
        <Icon name="check" class="accent" />
      </Show>
    </div>
  )
}
