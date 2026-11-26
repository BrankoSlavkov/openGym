/** @jsxImportSource @solidjs/web */
// openGym's own date field (#809), in Solid (migration-plan.md, B2). The React one (DateField.tsx)
// stays for the React callers until they convert; both share date-field-core.ts. A plain button that
// looks like the app's other fields and opens a month grid (date-field/DatePicker.solid.tsx). The
// value stays an ISO 'YYYY-MM-DD' string, exactly what the native input gave.
//
//   <DateField value={date()} max={todayISO()} onChange={setDate} label="Date" />
//   <DateField compact ... />   inside a Row, in place of <input type="date" class="timef">
import { Show } from 'solid-js'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { useStore } from '../store/useStore.ts'
import Icon from './Icon.solid.tsx'
import { dateFieldText, ISO } from './date-field-core.ts'
import DatePicker, { type PickerProps } from './date-field/DatePicker.solid.tsx'

export const datePickerSheet = (opts: Omit<PickerProps, 'close'>) =>
  openSolidSheet((close) => <DatePicker {...opts} close={close} />)

export interface DateFieldProps {
  value?: string
  min?: string
  max?: string
  label?: string
  onChange: (value: string) => void
  compact?: boolean
  class?: string
}

export default function DateField(props: DateFieldProps) {
  const weekStart = useStore.select((s) => s.S.weekStart)
  // Drawn again with the profile, like every other date on screen.
  const text = () => {
    weekStart()
    return dateFieldText(props.value, !!props.compact)
  }
  return (
    <button
      type="button"
      value={props.value || ''}
      data-datefield
      class={(props.compact ? 'timef' : 'field') + ' datef ' + (props.class ?? '')}
      aria-haspopup="dialog"
      aria-label={props.label ? props.label + ': ' + text() : text()}
      onClick={() =>
        datePickerSheet({
          value: props.value,
          min: props.min,
          max: props.max,
          label: props.label,
          onPick: (v) => props.onChange(v),
        })
      }
    >
      <Show when={ISO.test(props.value || '')} fallback={<span class="datef-ph">{text()}</span>}>
        <time datetime={props.value}>{text()}</time>
      </Show>
      <Show when={!props.compact}>
        <Icon name="calendar" />
      </Show>
    </button>
  )
}
