/** @jsxImportSource @solidjs/web */
// The log sheet's last three weigh-ins, each deletable in one tap, and the way to all of them once
// there are more (migration-plan.md, B2; was in BwSheet.tsx).
import { For, Show } from 'solid-js'
import type { WeighIn, WeightUnit } from '../../../lib/domain-types.ts'
import Button from '../../Button.solid.tsx'
import WeighInRow from '../WeighInRow.solid.tsx'
import { weighInsSheet } from '../WeighInsSheet.solid.tsx'

export interface BwRecentProps {
  recent: (WeighIn & { d: string })[]
  more: boolean
  unit: WeightUnit
}

export default function BwRecent(props: BwRecentProps) {
  return (
    <>
      <h4 class="sec">Recent weigh-ins</h4>
      <div class="list" style={{ gap: '0' }}>
        <For each={props.recent}>{(r) => <WeighInRow d={r.d} r={r} unit={props.unit} />}</For>
      </div>
      <Show when={props.more}>
        <div class="row" style={{ 'justify-content': 'flex-end', 'margin-top': '6px' }}>
          <Button size="sm" variant="ghost" trailingIcon="chevronRight" onClick={() => weighInsSheet()}>
            All weigh-ins
          </Button>
        </div>
      </Show>
    </>
  )
}
