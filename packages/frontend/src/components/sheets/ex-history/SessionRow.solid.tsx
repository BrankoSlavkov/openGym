/** @jsxImportSource @solidjs/web */
// One past session in the exercise history: its date and PR, the sets the way the rest of the app
// labels them with a trophy on each record set, its volume and estimated 1RM, and the session's own
// number at the end. migration-plan.md, B4.
import { createMemo, For, Show } from 'solid-js'
import type { AppState } from '../../../lib/domain-types.ts'
import type { HistorySession } from '../../../lib/exercise-history.ts'
import { fmtDate, fmtNum } from '../../../lib/format.ts'
import { setLabel } from '../../../lib/history.ts'
import type { RecordKind } from '../../../lib/set-records.ts'
import { speedUnitOf } from '../../../lib/speed.ts'
import Icon from '../../Icon.solid.tsx'
import RecordBadge from '../../RecordBadge.solid.tsx'
import { sessionTail } from './history-view.ts'

export interface SessionRowProps {
  s: HistorySession
  exId: string
  st: AppState
  recs: RecordKind[][]
  unit: string | undefined
  assisted: boolean
}

export default function SessionRow(props: SessionRowProps) {
  const tail = createMemo(() => sessionTail(props.st, props.s))
  return (
    <div class="item" style={{ 'align-items': 'flex-start' }}>
      <div class="grow">
        <div class="tt">
          {fmtDate(props.s.d, true)}{' '}
          <Show when={props.s.pr}>
            <span class="pr">
              <Icon name="trophy" />
              PR
            </span>
          </Show>
        </div>
        <div class="ss">
          <For each={props.s.sets}>
            {(x, j) => (
              <>
                <Show when={j() > 0}>{'  ·  '}</Show>
                {setLabel(props.exId, x, props.s.target, speedUnitOf(props.st))}
                <Show when={(props.recs[j()]?.length ?? 0) > 0}>
                  <RecordBadge kinds={props.recs[j()] ?? []} assisted={props.assisted} />
                </Show>
              </>
            )}
          </For>
        </div>
        <Show when={tail()}>
          <div class="small dim" style={{ 'margin-top': '3px' }}>
            {tail()}
          </div>
        </Show>
      </div>
      <Show when={props.s.value != null && props.s.value > 0}>
        <b class="accent nocap" style={{ 'white-space': 'nowrap' }}>
          {fmtNum(props.s.value ?? 0)} {props.unit}
        </b>
      </Show>
    </div>
  )
}
