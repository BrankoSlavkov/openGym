/** @jsxImportSource @solidjs/web */
// The chip row at the top of the workout (#323), and the session's muscle map (#670) at its end.
// The map rides at the end of the chip row, which scrolls sideways anyway, so it costs no height;
// with the chips off it sits in the header (SessionMap there). Cards and Focus draw the row above
// the card, the list in its pinned header.
import { Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { componentStyles } from '../Workout.styles.ts'
import WorkoutChips from '../../components/WorkoutChips.solid.tsx'
import { SessionMapButton } from '../../components/SessionMuscles.solid.tsx'
import type { ExerciseChip } from '../../lib/exercise-chips.ts'
import type { WorkoutState } from './create-workout-state.solid.ts'

/** Whether Settings shows the chip row, and there is something to chip. */
export const chipRowShown = (w: WorkoutState) => w.wc().exerciseChips && w.entries().length > 0

export function SessionMap(props: { w: WorkoutState }) {
  return (
    <Show when={props.w.wc().muscleMap}>
      <SessionMapButton entries={props.w.entries()} body={props.w.S().body} />
    </Show>
  )
}

export default function WorkoutChipRow(props: { w: WorkoutState; onPick: (chip: ExerciseChip) => void }) {
  return (
    <div {...sx('wchips-row', componentStyles.wchipsRow)}>
      <WorkoutChips
        entries={props.w.entries()}
        cur={props.w.listMode() ? props.w.visibleExercise() : props.w.cur()}
        onPick={props.onPick}
      />
      <SessionMap w={props.w} />
    </div>
  )
}
