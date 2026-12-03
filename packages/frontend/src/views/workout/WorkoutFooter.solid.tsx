/** @jsxImportSource @solidjs/web */
// The end of the running workout (ActiveWorkout.solid.tsx): Prev and Next, add an exercise, the
// session note, the exercise buttons and Finish.
import * as stylex from '@stylexjs/stylex'
import { Show, createMemo } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { styles, componentStyles } from '../Workout.styles.ts'
import { finishWorkout } from '../../components/sheets/finish/finish-flow.ts'
import { sessionNoteSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import Icon from '../../components/Icon.solid.tsx'
import Button from '../../components/Button.solid.tsx'
import { canMoveActiveWorkoutUnit } from '../../lib/active-workout-order.ts'
import type { WorkoutState } from './create-workout-state.solid.ts'
import type { WorkoutActions } from './create-workout-actions.solid.ts'
import { finishLine } from './workout-screen-core.ts'

export default function WorkoutFooter(props: {
  w: WorkoutState
  act: WorkoutActions
  swapExercise: (idx: number) => void
}) {
  const w = props.w
  const act = props.act
  const finish = createMemo(() => finishLine(w.A(), w.editing()))
  const noteRow = stylex.attrs(componentStyles.endNoteRow)
  const buttons = () => w.wc().exerciseButtons && w.entries().length > 0
  return (
    <>
      <div style={{ height: '12px' }} />
      <Show when={!w.listMode()}>
        <div class="row">
          <Button icon="chevronLeft" disabled={w.unitIdx() <= 0} onClick={() => act.navigateUnit(-1)}>
            Prev
          </Button>
          <Button
            trailingIcon="chevronRight"
            disabled={w.unitIdx() < 0 || w.unitIdx() >= w.units().length - 1}
            onClick={() => act.navigateUnit(1)}
          >
            Next
          </Button>
        </div>
        <div style={{ height: '10px' }} />
      </Show>
      <Show when={buttons() && w.listMode()}>
        <div class="muted small" style={{ 'margin-bottom': '6px' }}>
          {`Move, swap and remove below act on the exercise marked ${'Current'}.`}
        </div>
      </Show>
      {/* The end of the workout (redesign 1.4.5, P3): adding an exercise and the session's note are
          one inset list of two rows, so the finish button under them is the one thing that stands out. */}
      <div {...sx('sect-b', componentStyles.end)}>
        <button type="button" {...sx('lrow tap', componentStyles.endAccent)} onClick={() => act.addExercise()}>
          <Icon name="plusCircle" class={sx(null, componentStyles.endIcon, componentStyles.endAccent).class} />
          <span class="lrow-m">
            <span class="lrow-t">Add exercise</span>
          </span>
        </button>
        <button
          type="button"
          class={'lrow tap ' + (noteRow.class ?? '')}
          style={noteRow.style}
          onClick={() => sessionNoteSheet()}
        >
          <Icon name="note" class={sx(null, componentStyles.endIcon, !!w.A().note && componentStyles.endNoteIcon).class} />
          <span class="lrow-m">
            <span class="lrow-t">{w.A().note ? 'Edit session note' : 'Add session note'}</span>
            <Show when={w.A().note}>
              <span {...sx('lrow-s', componentStyles.endNote)}>{w.A().note}</span>
            </Show>
          </span>
          <Icon name="chevronRight" class="lrow-c" />
        </button>
      </div>
      <Show when={buttons()}>
        <div style={{ height: '6px' }} />
        <div class="row">
          <Button
            size="sm"
            icon="chevronUp"
            aria-label="Move up"
            disabled={w.working() || !canMoveActiveWorkoutUnit(w.A(), w.cur(), -1)}
            onClick={() => act.moveUnitAt(w.cur(), -1)}
          >
            Move up
          </Button>
          <Button
            size="sm"
            trailingIcon="chevronDown"
            aria-label="Move down"
            disabled={w.working() || !canMoveActiveWorkoutUnit(w.A(), w.cur(), 1)}
            onClick={() => act.moveUnitAt(w.cur(), 1)}
          >
            Move down
          </Button>
        </div>
        <div style={{ height: '6px' }} />
        <div style={{ display: 'flex', 'justify-content': 'center' }}>
          <Button
            size="sm"
            icon="swap"
            aria-label="Swap exercise"
            disabled={w.working()}
            onClick={() => props.swapExercise(w.cur())}
          >
            Swap exercise
          </Button>
        </div>
        <div style={{ height: '6px' }} />
        <div style={{ display: 'flex', 'justify-content': 'center' }}>
          <Button
            size="sm"
            icon="minus"
            style={{ color: 'var(--red)' }}
            disabled={w.working()}
            onClick={() => act.remove().removeExerciseSheet()}
          >
            Remove exercise
          </Button>
        </div>
      </Show>
      <div style={{ height: '16px' }} />
      {/* Full-width primary once every set is done; before that the quiet "Finish workout early". */}
      <button class={finish().allDone ? 'btn primary' : 'btn ghost dim'} onClick={() => finishWorkout()}>
        {finish().label}
      </button>
      <div {...sx('workout-end-spacer', styles.workoutEndSpacer)} />
    </>
  )
}
