/** @jsxImportSource @solidjs/web */
// A year's twelve months in the date picker, reached from the title (migration-plan.md, B2; was in
// DateField.tsx). Months outside the range are disabled.
import { For } from 'solid-js'
import { MONTHS, MONTHS_LONG } from '../../lib/format.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../DateField.styles.ts'
import { monthKey, monthOut } from '../date-field-core.ts'

export interface MonthGridProps {
  y: number
  m: number
  today: string
  min?: string
  max?: string
  onPickMonth: (m: number) => void
}

export default function MonthGrid(props: MonthGridProps) {
  return (
    <div {...sx('datep-months', styles.datepMonths)} role="group" aria-label={String(props.y)} data-year={props.y}>
      <For each={MONTHS}>
        {(short, i) => (
          <button
            type="button"
            data-month={i()}
            class={[
              'cal-d datep-m',
              { sel: i() === props.m, today: monthKey(props.y, i()) === props.today.slice(0, 7) },
            ]}
            disabled={monthOut(props.y, i(), props.min, props.max)}
            aria-label={MONTHS_LONG[i()] + ' ' + props.y}
            aria-pressed={i() === props.m ? 'true' : 'false'}
            onClick={() => props.onPickMonth(i())}
          >
            {short}
          </button>
        )}
      </For>
    </div>
  )
}
