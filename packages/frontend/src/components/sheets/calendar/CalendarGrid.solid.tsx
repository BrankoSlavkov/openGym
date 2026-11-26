/** @jsxImportSource @solidjs/web */
// The training calendar's grid: weekday heads, the month's cells (calendar-model.ts) and, with the
// streak shown, a mark closing each week's row (migration-plan.md, B2; was in CalendarSheet.tsx).
// The cells are keyed by their place, so a profile change updates them in place. The week marks are
// still React (StreakCalendar.tsx, F-prep), each in an island.
import { For, Match, Show, Switch as Choice } from 'solid-js'
import { DAYS, fmtDate, weekOrder } from '../../../lib/format.ts'
import { ReactIsland } from '../../../solid/ReactIsland.solid.tsx'
import { WeekMark } from '../shared/react-sheet-parts.ts'
import type { Cell, DayCell } from './calendar-model.ts'

export interface CalendarGridProps {
  cells: Cell[]
  ws: number
  /** The streak is shown: an eighth column for the week marks. */
  streak: boolean
  selDay: string | null
  selWk: string | null
  onDay: (cell: DayCell) => void
  onSelectWeek: (wk: string | null) => void
}

function DayButton(props: { cell: DayCell; streak: boolean; selDay: string | null; onDay: (c: DayCell) => void }) {
  return (
    <button
      class={[props.cell.cls, { 'sel-day': props.selDay === props.cell.iso }]}
      title={props.cell.title}
      aria-pressed={
        props.cell.missed && props.streak ? (props.selDay === props.cell.iso ? 'true' : 'false') : undefined
      }
      aria-label={props.cell.missed ? fmtDate(props.cell.iso, true) + ': ' + 'Missed plan' : undefined}
      onClick={() => props.onDay(props.cell)}
    >
      <span>{props.cell.d}</span>
      <i class={props.cell.dot} />
    </button>
  )
}

export default function CalendarGrid(props: CalendarGridProps) {
  return (
    <div class={'cal-grid' + (props.streak ? ' with-wk' : '')}>
      <For each={weekOrder(props.ws)}>{(d) => <div class="cal-h">{DAYS[d]}</div>}</For>
      <Show when={props.streak}>
        <div class="cal-h" aria-hidden="true" />
      </Show>
      <For each={props.cells} keyed={(c) => c.key}>
        {(c) => (
          <Choice>
            <Match when={c().kind === 'day' && (c() as DayCell)}>
              {(day) => <DayButton cell={day()} streak={props.streak} selDay={props.selDay} onDay={props.onDay} />}
            </Match>
            <Match when={c().kind === 'wk' && (c() as Extract<Cell, { kind: 'wk' }>)}>
              {(w) => (
                <ReactIsland
                  component={WeekMark}
                  props={{
                    wk: w().wk,
                    entry: w().entry,
                    selected: props.selWk === w().wk,
                    onSelect: props.onSelectWeek,
                  }}
                />
              )}
            </Match>
            <Match when={c().kind === 'blank'}>
              <div />
            </Match>
          </Choice>
        )}
      </For>
    </div>
  )
}
