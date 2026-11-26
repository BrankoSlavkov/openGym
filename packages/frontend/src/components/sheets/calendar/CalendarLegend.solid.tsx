/** @jsxImportSource @solidjs/web */
// What the calendar's dots mean; the day-note, recovery and sport entries only in a month that has
// one (migration-plan.md, B2; was in CalendarSheet.tsx).
import { Show } from 'solid-js'

export default function CalendarLegend(props: { notes: boolean; recovery: boolean; sport: boolean }) {
  return (
    <div class="cal-legend">
      <span>
        <i style={{ background: 'var(--acc)' }} />
        Trained
      </span>
      <span>
        <i style={{ background: 'var(--label-3)' }} />
        Planned
      </span>
      <span>
        <i style={{ background: 'var(--orange)' }} />
        Rescheduled
      </span>
      <span>
        <i class="miss" />
        Missed plan
      </span>
      <Show when={props.notes}>
        <span>
          <i style={{ background: 'var(--indigo)' }} />
          Day note
        </span>
      </Show>
      <Show when={props.recovery}>
        <span>
          <i style={{ background: 'var(--teal)' }} />
          Recovery
        </span>
      </Show>
      <Show when={props.sport}>
        <span>
          <i style={{ background: 'var(--blue)' }} />
          Sport
        </span>
      </Show>
    </div>
  )
}
