import * as stylex from '@stylexjs/stylex'
import { styles } from './SetRecord.styles.ts'
import Icon from './Icon.tsx'
import { recordHintText, type RecordHint } from '../lib/set-records.ts'
import { recordKindsText } from './set-record-core.ts'

// The record marks of lib/set-records.js, in the workout, in History and on the day's workout.
// A record is said in words, not only with the trophy, so each kind reads as the claim it is.

/** Under a set row: the trophy and what kind of record the set just set. */
export function RecordMark({ kinds, assisted }: { kinds?: readonly string[] | null; assisted?: boolean }) {
  const text = recordKindsText(kinds, assisted)
  if (!text) return null
  return (
    <div className="setrec" role="status">
      <Icon name="trophy" />
      <span>
        <b>Record!</b> {text}
      </span>
    </div>
  )
}

/** After a set in History or the day view: a small trophy with the kinds as its name. */
export function RecordBadge({ kinds, assisted }: { kinds?: readonly string[] | null; assisted?: boolean }) {
  const text = recordKindsText(kinds, assisted)
  if (!text) return null
  return (
    <span
      className={'setrec-mark ' + stylex.props(styles.setrecMark).className}
      role="img"
      aria-label={`Record: ${text}`}
      title={text}
    >
      <Icon name="trophy" />
    </span>
  )
}

/** Under the next open set: how close it is to a record, quietly. */
export function RecordHintLine({ hint }: { hint?: RecordHint | null }) {
  const text = recordHintText(hint)
  if (!text) return null
  return (
    <div className="setrec-hint">
      <Icon name="chartLine" />
      <span>{text}</span>
    </div>
  )
}
