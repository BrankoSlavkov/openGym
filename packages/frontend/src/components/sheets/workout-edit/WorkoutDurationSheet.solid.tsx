/** @jsxImportSource @solidjs/web */
// Correcting how long a saved session ran: mostly the workout nobody ended until they got home
// (Discord). The start stays, the end follows it; the sets, the order of history and the badges
// do not depend on the length and are left alone. migration-plan.md, B5; was WorkoutEditSheets.tsx.
import { createSignal, Show, untrack } from 'solid-js'
import { durationMinOf, setWorkoutDuration, MAX_DURATION_MIN } from '../../../lib/workout-date.ts'
import type { Workout } from '../../../lib/domain-types.ts'
import { openSolidSheet } from '../../../shell/solid-sheet.ts'
import { Button, Stepper } from '../../ui.solid.ts'
import { toast, updateGet } from '../shared/store.ts'
import type { WorkoutEditProps } from './WorkoutDateSheet.solid.tsx'

const TOO_SHORT = 'Enter how long it took (at least 1 minute).'
const TOO_LONG = 'That’s more than a day. Keep it to 24 hours or less.'

function WorkoutDurationEdit(props: WorkoutEditProps) {
  const w = untrack(() => props.w)
  const [dur, setDur] = createSignal(durationMinOf(w))
  // A cleared field reads as 0, and saving that made the session one minute long without a word
  // (QA 1.3.9): it is refused with the reason under the field, and the saved length stays.
  const durInvalid = () => !(dur() >= 1)
  const durTooLong = () => dur() > MAX_DURATION_MIN
  const save = () => {
    if (durInvalid()) {
      toast(TOO_SHORT)
      return
    }
    if (durTooLong()) {
      toast(TOO_LONG)
      return
    }
    const minutes = dur()
    const changed = updateGet((s) => {
      const next = setWorkoutDuration(s.workouts, w, minutes) // at least a minute, however the field was left
      if (!next) return false
      s.workouts = next
      return true
    })
    props.close()
    if (!changed) return
    props.onDone?.()
    toast('Duration changed')
  }
  return (
    <>
      <h3>Change duration</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Forgot to finish on time? Set how long the session really took. It keeps its start time and its sets.
      </div>
      {/* min 0, not 1: the stepper would put a cleared field back to 1 as it lost focus to Save. */}
      {/* No max either: one would cut a typo down to a day on blur and save that without a word. */}
      <Stepper
        label="Duration"
        unit="min"
        value={dur()}
        step={5}
        min={0}
        decimal={false}
        invalid={durInvalid() || durTooLong()}
        onChange={(v) => setDur(Math.round(v))}
      />
      <Show when={durInvalid()}>
        <div class="small" style={{ color: 'var(--red)', 'margin-top': '6px' }}>
          {TOO_SHORT}
        </div>
      </Show>
      <Show when={durTooLong()}>
        <div class="small" style={{ color: 'var(--red)', 'margin-top': '6px' }}>
          {TOO_LONG}
        </div>
      </Show>
      <div style={{ height: '18px' }} />
      <Button variant="primary" onClick={save}>
        Save
      </Button>
    </>
  )
}

export const workoutDurationSheet = (w: Workout, onDone?: (() => void) | null) =>
  openSolidSheet((close) => <WorkoutDurationEdit w={w} onDone={onDone} close={close} />)
