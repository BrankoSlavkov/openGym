// The trophy in exercise history. Its accessible name lists the kinds of records set.
import { createMemo, Show } from 'solid-js'
import { sx } from '../solid/sx.ts'
import Icon from './Icon.tsx'
import { styles } from './SetRecord.styles.ts'
import { recordKindsText } from './set-record-core.ts'

export default function RecordBadge(props: { kinds?: readonly string[] | null; assisted?: boolean }) {
  const text = createMemo(() => recordKindsText(props.kinds, props.assisted))
  return (
    <Show when={text()}>
      <span {...sx('setrec-mark', styles.setrecMark)} role="img" aria-label={`Record: ${text()}`} title={text()}>
        <Icon name="trophy" />
      </span>
    </Show>
  )
}
