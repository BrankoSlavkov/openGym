import * as stylex from '@stylexjs/stylex'
import { styles, componentStyles } from '../Workout.styles.ts'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { finishWorkout, sessionNoteSheet } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import { canMoveActiveWorkoutUnit } from '../../lib/active-workout-order.ts'

// The end of the running workout (ActiveWorkout.tsx): Prev and Next, add an exercise, the session
// note, the exercise buttons and Finish.
export default function WorkoutFooter({
  A,
  units,
  unitIdx,
  cur,
  listMode,
  editing,
  working,
  wc,
  navigateUnit,
  addExercise,
  moveCurrentUnit,
  swapExercise,
  removeExerciseSheet,
}: {
  A: ActiveSession
  units: number[][]
  unitIdx: number
  cur: number
  listMode: boolean
  editing: boolean
  working: boolean
  wc: ReturnType<typeof workoutControls>
  navigateUnit: (direction: number) => void
  addExercise: () => void
  moveCurrentUnit: (direction: number) => void
  swapExercise: (idx: number) => void
  removeExerciseSheet: () => void
}) {
  return (
    <>
      <div style={{ height: 12 }} />
      {!listMode && (
        <div className="row">
          <Button icon="chevronLeft" disabled={unitIdx <= 0} onClick={() => navigateUnit(-1)}>
            Prev
          </Button>
          <Button
            trailingIcon="chevronRight"
            disabled={unitIdx < 0 || unitIdx >= units.length - 1}
            onClick={() => navigateUnit(1)}
          >
            Next
          </Button>
        </div>
      )}
      {!listMode && <div style={{ height: 10 }} />}
      {wc.exerciseButtons && listMode && A.entries.length > 0 && (
        <div className="muted small" style={{ marginBottom: 6 }}>
          {`Move, swap and remove below act on the exercise marked ${'Current'}.`}
        </div>
      )}
      {/* The end of the workout (redesign 1.4.5, P3): adding an exercise and the session's note are
        one inset list of two rows, not two centred text buttons 40px apart, so the finish button
        under them is the one thing that stands out. Wrapping up is when you know how the session
        went, so the note sits here with the finish rather than in the header. */}
      <div className={'sect-b ' + stylex.props(componentStyles.end).className}>
        <button
          type="button"
          className={'lrow tap ' + stylex.props(componentStyles.endAccent).className}
          onClick={addExercise}
        >
          <Icon
            name="plusCircle"
            className={stylex.props(componentStyles.endIcon, componentStyles.endAccent).className}
          />
          <span className="lrow-m">
            <span className="lrow-t">Add exercise</span>
          </span>
        </button>
        <button
          type="button"
          className={'lrow tap ' + stylex.props(componentStyles.endNoteRow).className}
          onClick={sessionNoteSheet}
        >
          <Icon
            name="note"
            className={stylex.props(componentStyles.endIcon, !!A.note && componentStyles.endNoteIcon).className}
          />
          <span className="lrow-m">
            <span className="lrow-t">{A.note ? 'Edit session note' : 'Add session note'}</span>
            {A.note && <span className={'lrow-s ' + stylex.props(componentStyles.endNote).className}>{A.note}</span>}
          </span>
          <Icon name="chevronRight" className="lrow-c" />
        </button>
      </div>
      {wc.exerciseButtons && A.entries.length > 0 && (
        <>
          <div style={{ height: 6 }} />
          <div className="row">
            <Button
              size="sm"
              icon="chevronUp"
              aria-label="Move up"
              disabled={working || !canMoveActiveWorkoutUnit(A, cur, -1)}
              onClick={() => moveCurrentUnit(-1)}
            >
              Move up
            </Button>
            <Button
              size="sm"
              trailingIcon="chevronDown"
              aria-label="Move down"
              disabled={working || !canMoveActiveWorkoutUnit(A, cur, 1)}
              onClick={() => moveCurrentUnit(1)}
            >
              Move down
            </Button>
          </div>
          <div style={{ height: 6 }} />
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Button
              size="sm"
              icon="swap"
              aria-label="Swap exercise"
              disabled={working}
              onClick={() => swapExercise(cur)}
            >
              Swap exercise
            </Button>
          </div>
          <div style={{ height: 6 }} />
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Button
              size="sm"
              icon="minus"
              style={{ color: 'var(--red)' }}
              disabled={working}
              onClick={removeExerciseSheet}
            >
              Remove exercise
            </Button>
          </div>
        </>
      )}
      <div style={{ height: 16 }} />
      {/* Finish is a full-width primary button once every set is done; before that it is the quiet
        "Finish workout early" line, since the header's Finish already covers the early way out. */}
      {(() => {
        const exDone = A.entries.filter((e) => e.sets?.length && e.sets.every((s) => s.done)).length
        const allDone = A.entries.length > 0 && exDone === A.entries.length
        return (
          <button className={allDone ? 'btn primary' : 'btn ghost dim'} onClick={finishWorkout}>
            {editing
              ? 'Save changes'
              : allDone
                ? 'Finish workout'
                : `Finish workout early · ${exDone + '/' + A.entries.length} exercises`}
          </button>
        )
      })()}
      <div className={'workout-end-spacer ' + stylex.props(styles.workoutEndSpacer).className} />
    </>
  )
}
