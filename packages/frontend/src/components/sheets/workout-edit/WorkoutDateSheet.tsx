/** @jsxImportSource @solidjs/web */
// Correcting when a saved session happened: typed in from another app, or logged on the wrong
// day. Only its place in history moves: the sets, the volume and the notes are the record, and
// the session keeps the length it had. The PR badges of the exercises it trained are worked out
// again, because "this was a record" is a claim about the sessions before it.
// migration-plan.md, B5; was WorkoutEditSheets.tsx.
import { createSignal, untrack } from 'solid-js'
import { todayISO } from '../../../lib/format.ts'
import { moveWorkout, sameWorkout, startTimeOf, durationMinOf, endsInFuture } from '../../../lib/workout-date.ts'
import type { Workout } from '../../../lib/domain-types.ts'
import { openSolidSheet } from '../../../shell/solid-sheet.ts'
import DateField from '../../DateField.solid.tsx'
import { Button, Row } from '../../ui.solid.ts'
import { S, toast, update } from '../shared/store.ts'

export interface WorkoutEditProps {
  w: Workout
  onDone?: (() => void) | null
  close: () => void
}

function WorkoutDateEdit(props: WorkoutEditProps) {
  const w = untrack(() => props.w)
  const [date, setDate] = createSignal(w.d)
  const [time, setTime] = createSignal(startTimeOf(w))
  const today = todayISO()
  const save = () => {
    const d = date()
    const t = time()
    if (!d || d > today) {
      toast('Pick a day up to today')
      return
    }
    // Nothing to do, and nothing to push: a no-op save and a workout deleted from another
    // sheet both just close.
    if (d === w.d && t === startTimeOf(w)) {
      props.close()
      return
    }
    if (!(S().workouts || []).some((x) => sameWorkout(x, w))) {
      props.close()
      return
    }
    // It keeps its length, so the end it would have is what has to be in the past.
    if (endsInFuture(d, t, durationMinOf(w))) {
      toast('That’s still in the future. Try an earlier start.')
      return
    }
    update((s) => {
      const next = moveWorkout(s.workouts, w, d, t)
      if (next) s.workouts = next
    })
    props.close()
    props.onDone?.()
    toast('Workout moved')
  }
  return (
    <>
      <h3>{'Change date & time'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        The session keeps its length. Personal records are worked out again from the new order.
      </div>
      <Row icon="calendar" title="Date">
        <DateField compact value={date()} max={today} onChange={setDate} label="Date" />
      </Row>
      <Row icon="clock" title="Start time">
        <input type="time" class="timef" value={time()} onInput={(e) => setTime(e.currentTarget.value)} />
      </Row>
      <div style={{ height: '18px' }} />
      <Button variant="primary" onClick={save}>
        Save
      </Button>
    </>
  )
}

export const workoutDateSheet = (w: Workout, onDone?: (() => void) | null) =>
  openSolidSheet((close) => <WorkoutDateEdit w={w} onDone={onDone} close={close} />)
