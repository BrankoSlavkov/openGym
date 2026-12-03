/** @jsxImportSource @solidjs/web */
// The notices under the workout's header (ActiveWorkout.solid.tsx): paused (#976), editing a saved
// workout, logging a past one, and the note pinned at this gym.
import { Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Workout.styles.ts'
import Icon from '../../components/Icon.solid.tsx'
import Button from '../../components/Button.solid.tsx'
import type { WorkoutState } from './create-workout-state.solid.ts'
import type { WorkoutActions } from './create-workout-actions.solid.ts'

export default function WorkoutNotices(props: { w: WorkoutState; act: WorkoutActions }) {
  const w = props.w
  const menu = () => props.act.menu()
  return (
    <>
      {/* Paused: said plainly, with the one thing to do about it. Set a set done and it resumes too. */}
      <Show when={w.paused()}>
        <div {...sx('wpause', styles.wpause)} role="status">
          <span {...sx('wpause-i', styles.wpauseI)} aria-hidden="true">
            <Icon name="pause" />
          </span>
          <div {...sx('wpause-m', styles.wpauseM)}>
            <div {...sx('wpause-t', styles.wpauseT)}>Workout paused</div>
            <div class="small muted">The clock and the rest wait for you.</div>
          </div>
          <Button
            variant="primary"
            size="sm"
            icon="play"
            onClick={() => menu().togglePause()}
            style={{ width: 'auto', flex: 'none' }}
          >
            Resume
          </Button>
        </div>
      </Show>
      <Show when={w.editing()}>
        <p class="muted small">Editing a saved workout. Date and duration stay unchanged.</p>
      </Show>
      <Show when={w.A().backfill}>
        <div class="muted small" style={{ 'margin-bottom': '8px' }}>
          Logging a past workout, so no rest timers.
        </div>
      </Show>
      {/* A note pinned at this gym for every workout here (journal → Pin at a gym). */}
      <Show when={menu().sessionPin}>
        {(pin) => (
          <div class="exnote gym-pin wk-gym-pin" role="note">
            <Icon
              name="mapPin"
              style={{ 'font-size': 'var(--fs-footnote)', 'margin-inline-end': '5px', 'vertical-align': '-2px' }}
            />
            <b>{pin().gym.name || 'My gym'}:</b> {pin().text}
          </div>
        )}
      </Show>
    </>
  )
}
