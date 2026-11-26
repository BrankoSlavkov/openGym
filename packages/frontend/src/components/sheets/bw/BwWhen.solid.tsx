/** @jsxImportSource @solidjs/web */
// The day and time of a weigh-in in the body-weight sheet (migration-plan.md, B2; was in
// BwSheet.tsx). The day is openGym's own date field, never after today; the time a native field.
import { todayISO } from '../../../lib/format.ts'
import DateField from '../../DateField.solid.tsx'

export interface BwWhenProps {
  date: string
  time: string
  onDate: (d: string) => void
  onTime: (t: string) => void
}

export default function BwWhen(props: BwWhenProps) {
  return (
    <div class="row bw-when">
      <label class="measure-date">
        <span>Date</span>
        <DateField value={props.date} max={todayISO()} onChange={(d) => props.onDate(d)} label="Date" />
      </label>
      <label class="measure-date bw-time">
        <span>Time</span>
        <input
          type="time"
          class="timef"
          value={props.time}
          aria-label="Time"
          onInput={(e) => props.onTime(e.currentTarget.value)}
        />
      </label>
    </div>
  )
}
