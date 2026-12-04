/** @jsxImportSource @solidjs/web */
// The running workout's pinned header (ActiveWorkout.solid.tsx): leave or close, the name, the
// clock and set count, the gym, the ⋯ and Finish; the progress bar with the volume so far (#774);
// in the list, the chip row. The notices under it are WorkoutNotices.solid.tsx.
import { Show, onCleanup } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { styles, componentStyles } from '../Workout.styles.ts'
import { nav } from '../../lib/nav.ts'
import { fmtVol, fmtDate } from '../../lib/format.ts'
import { finishWorkout, finishWorkoutSheet } from '../../components/sheets/finish/finish-flow.ts'
import { exitWorkoutEdit } from '../../components/sheets/edit-exit/workout-edit-exit.ts'
import Elapsed from '../../components/Elapsed.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import type { ExerciseChip } from '../../lib/exercise-chips.ts'
import WorkoutChipRow, { SessionMap, chipRowShown } from './WorkoutChipRow.solid.tsx'
import type { WorkoutState } from './create-workout-state.solid.ts'
import type { WorkoutActions } from './create-workout-actions.solid.ts'

export default function WorkoutHeader(props: {
  w: WorkoutState
  act: WorkoutActions
  onPickChip: (chip: ExerciseChip) => void
}) {
  const w = props.w
  const menu = () => props.act.menu()
  const width = () => (w.total() ? (w.done() / w.total()) * 100 : 0) + '%'
  onCleanup(() => (w.hdrRef.current = null))
  return (
    // In list mode the whole session scrolls under the header, so it stays pinned.
    <div class={'whdr' + (w.listMode() ? ' stick' : '')} ref={(el) => (w.hdrRef.current = el)}>
      {/* ⌄ leaves the screen and keeps the session running; in the editor of a saved workout the ✕
          closes the editor. Finish opens the Finish sheet (#751); the editor's Save saves at once. */}
      <div class="hdr whdr-bar">
        <Show
          when={w.editing()}
          fallback={
            <button class="iconbtn" aria-label="Minimize" title="Minimize" onClick={() => nav('/home')}>
              <Icon name="chevronDown" />
            </button>
          }
        >
          <button class="iconbtn" aria-label="Close editor" title="Close editor" onClick={() => exitWorkoutEdit()}>
            <Icon name="xmark" />
          </button>
        </Show>
        <div {...sx('whdr-mid', componentStyles.whdrMid)}>
          <div {...sx('whdr-name', styles.whdrName)}>{w.A().name}</div>
          <div class="sub">
            <Show
              when={!(w.A().backfill || w.editing())}
              fallback={fmtDate(w.A().d, true)}
            >
              <Show when={w.paused()}>
                <span {...sx('whdr-paused', styles.whdrPaused)}>Paused </span>
              </Show>
              <Elapsed start={w.A().start ?? 0} pausedAt={w.A().pausedAt} />
            </Show>{' '}
            · {`${w.done() + '/' + w.total()} sets`}
          </div>
          <Show when={menu().gymShown}>
            {(gym) => (
              <Show
                when={menu().gymSwitchable}
                fallback={
                  <span class="whdr-gym">
                    <Icon name="house" />
                    {gym()}
                  </span>
                }
              >
                <button
                  type="button"
                  class="whdr-gym"
                  onClick={() => menu().openGymMenu()}
                  aria-label={`Gym: ${gym()}`}
                >
                  <Icon name="house" />
                  {gym()}
                </button>
              </Show>
            )}
          </Show>
        </div>
        <Show when={!chipRowShown(w)}>
          <SessionMap w={w} />
        </Show>
        <button
          class="iconbtn"
          data-tour="workout-more"
          aria-label="Workout options"
          title="Workout options"
          onClick={() => menu().openViewMenu()}
        >
          <Icon name="more" />
        </button>
        <button
          class="btn primary pill whdr-finish"
          data-tour="finish"
          aria-label={w.editing() ? 'Save changes' : undefined}
          onClick={() =>
            w.editing() ? finishWorkout() : finishWorkoutSheet({ onDiscard: () => menu().discardWorkout() })
          }
        >
          {w.editing() ? 'Save' : 'Finish'}
        </button>
      </div>
      {/* The volume rides at the end of the progress bar (#774): one line that never wraps. */}
      <Show
        when={w.weight().weighable}
        fallback={
          <div class="wprog">
            <i style={{ width: width() }} />
          </div>
        }
      >
        <div class="wprog-row">
          <div class="wprog">
            <i style={{ width: width() }} />
          </div>
          <span {...sx('wvol', styles.wvol)} data-session-volume>
            {fmtVol(w.weight().vol, w.S().unit)}
          </span>
        </div>
      </Show>
      {/* In the list the chips ride in the pinned header, one tap from anywhere in a long stack. */}
      <Show when={w.listMode() && chipRowShown(w)}>
        <WorkoutChipRow w={w} onPick={props.onPickChip} />
      </Show>
    </div>
  )
}
