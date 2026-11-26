/** @jsxImportSource @solidjs/web */
// One month's days in the date picker, in the training calendar's cells: accent ring on today, the
// profile's first weekday, days outside the range disabled, one tab stop that the arrow keys move
// (migration-plan.md, B2; was in DateField.tsx).
import { createMemo, For, Repeat } from 'solid-js'
import { DAYS, fmtDate, MONTHS_LONG, weekDayOffset, weekOrder } from '../../lib/format.ts'
import { dayOut, isoOf } from '../date-field-core.ts'

export interface DayGridProps {
  y: number
  m: number
  ws: number
  value?: string
  today: string
  focusIso: string
  min?: string
  max?: string
  ref: (el: HTMLDivElement) => void
  onKey: (e: KeyboardEvent) => void
  onFocusDay: (iso: string) => void
  onPick: (iso: string) => void
}

export default function DayGrid(props: DayGridProps) {
  const offset = createMemo(() => weekDayOffset(new Date(props.y, props.m, 1).getDay(), props.ws))
  const isos = createMemo(() => {
    const n = new Date(props.y, props.m + 1, 0).getDate()
    return Array.from({ length: n }, (_, i) => isoOf(props.y, props.m, i + 1))
  })
  return (
    <div
      class="cal-grid datep-grid"
      role="group"
      aria-label={MONTHS_LONG[props.m] + ' ' + props.y}
      ref={(el) => props.ref(el)}
      onKeyDown={(e) => props.onKey(e)}
    >
      <For each={weekOrder(props.ws)}>
        {(d) => (
          <div class="cal-h" aria-hidden="true">
            {DAYS[d]}
          </div>
        )}
      </For>
      <Repeat count={offset()}>{() => <div />}</Repeat>
      <For each={isos()}>
        {(iso) => (
          <button
            type="button"
            data-iso={iso}
            class={['cal-d', { sel: iso === props.value, today: iso === props.today }]}
            disabled={dayOut(iso, props.min, props.max)}
            tabindex={iso === props.focusIso ? 0 : -1}
            aria-label={fmtDate(iso, true, true)}
            aria-pressed={iso === props.value ? 'true' : 'false'}
            aria-current={iso === props.today ? 'date' : undefined}
            onFocus={() => props.onFocusDay(iso)}
            onClick={() => props.onPick(iso)}
          >
            <span>{Number(iso.slice(8))}</span>
          </button>
        )}
      </For>
    </div>
  )
}
