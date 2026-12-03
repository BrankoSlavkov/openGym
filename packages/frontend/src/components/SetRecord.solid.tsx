/** @jsxImportSource @solidjs/web */
// The record marks of lib/set-records.ts in the workout, in Solid (migration-plan.md, E1; the React
// ones, SetRecord.tsx, stay for the React workout until E3). A record is said in words, not only
// with the trophy, so each kind reads as the claim it is. The words are set-record-core.ts.
import { createMemo, Show } from 'solid-js'
import { recordHintText, type RecordHint } from '../lib/set-records.ts'
import Icon from './Icon.solid.tsx'
import { recordKindsText } from './set-record-core.ts'

export { default as RecordBadge } from './RecordBadge.solid.tsx'

/** Under a set row: the trophy and what kind of record the set just set. */
export function RecordMark(props: { kinds?: readonly string[] | null; assisted?: boolean }) {
  const text = createMemo(() => recordKindsText(props.kinds, props.assisted))
  return (
    <Show when={text()}>
      <div class="setrec" role="status">
        <Icon name="trophy" />
        <span>
          <b>Record!</b> {text()}
        </span>
      </div>
    </Show>
  )
}

/** Under the next open set: how close it is to a record, quietly. */
export function RecordHintLine(props: { hint?: RecordHint | null }) {
  const text = createMemo(() => recordHintText(props.hint))
  return (
    <Show when={text()}>
      <div class="setrec-hint">
        <Icon name="chartLine" />
        <span>{text()}</span>
      </div>
    </Show>
  )
}
