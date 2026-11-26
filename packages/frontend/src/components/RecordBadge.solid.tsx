/** @jsxImportSource @solidjs/web */
// After a set in the exercise history: a small trophy with the record kinds as its name (Solid; the
// React RecordBadge in SetRecord.tsx stays for the workout screens and the day's workout). The words
// are set-record-core.ts. migration-plan.md, B4.
import { createMemo, Show } from 'solid-js'
import { sx } from '../solid/sx.ts'
import Icon from './Icon.solid.tsx'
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
