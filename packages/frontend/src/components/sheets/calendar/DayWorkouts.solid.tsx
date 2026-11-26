/** @jsxImportSource @solidjs/web */
// A calendar day with more than one workout: the list, each opening its details (migration-plan.md,
// B2; was inline in CalendarSheet.tsx).
import { For } from 'solid-js'
import type { Workout } from '../../../lib/domain-types.ts'
import { fmtDate } from '../../../lib/format.ts'
import WorkoutRow from '../WorkoutRow.solid.tsx'

export default function DayWorkouts(props: { iso: string; ws: Workout[]; onPick: (w: Workout) => void }) {
  return (
    <>
      <h3>{fmtDate(props.iso, true)}</h3>
      <div class="list">
        <For each={props.ws}>{(w) => <WorkoutRow w={w} onClick={() => props.onPick(w)} />}</For>
      </div>
    </>
  )
}
