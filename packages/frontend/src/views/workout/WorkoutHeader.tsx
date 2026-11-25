import type { ReactNode, RefObject } from 'react'
import * as stylex from '@stylexjs/stylex'
import { styles, componentStyles } from '../Workout.styles.ts'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { useNavigate } from '../../router/hooks.tsx'
import { fmtVol, fmtDate } from '../../lib/format.ts'
import { finishWorkout, exitWorkoutEdit, finishWorkoutSheet } from '../../sheets.tsx'
import Elapsed from '../../components/Elapsed.tsx'
import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import { workoutMenu } from './workout-menu.ts'
import type { ProfileState } from './store-types.ts'

// The running workout's pinned header (ActiveWorkout.tsx) and the notices under it.
export default function WorkoutHeader({
  A,
  S,
  nav,
  editing,
  paused,
  done,
  total,
  vol,
  weighable,
  listMode,
  hdrRef,
  chipRow,
  sessionMap,
  gymShown,
  gymSwitchable,
  sessionPin,
  openGymMenu,
  openViewMenu,
  discardWorkout,
  togglePause,
}: {
  A: ActiveSession
  S: ProfileState
  nav: ReturnType<typeof useNavigate>
  editing: boolean
  paused: boolean
  done: number
  total: number
  vol: number
  weighable: boolean
  listMode: boolean
  hdrRef: RefObject<HTMLDivElement | null>
  chipRow: ReactNode
  sessionMap: ReactNode
  gymShown: string | null
  gymSwitchable: boolean
  sessionPin: ReturnType<typeof workoutMenu>['sessionPin']
  openGymMenu: () => void
  openViewMenu: () => void
  discardWorkout: () => void
  togglePause: () => void
}) {
  return (
    <>
      {/* In list mode the whole session scrolls under the header, so the header (name, clock,
        set counter, discard/finish, progress) stays pinned — the one thing you want in view
        while you are somewhere in the middle of a long stack. Cards mode never scrolls far. */}
      <div className={'whdr' + (listMode ? ' stick' : '')} ref={hdrRef}>
        {/* ⌄ leaves the screen and keeps the session running (the tab bar's Resume brings it back);
        in the editor of a saved workout it is the ✕ that closes the editor. Finish is a labelled pill
        rather than a check that looked like a set tick: it opens the Finish sheet (Finish and save,
        Discard, the only way to discard, #751), the editor's Save saves at once. */}
        <div className="hdr whdr-bar">
          {editing ? (
            <button
              className="iconbtn"
              aria-label="Close editor"
              title="Close editor"
              onClick={() => exitWorkoutEdit()}
            >
              <Icon name="xmark" />
            </button>
          ) : (
            <button className="iconbtn" aria-label="Minimize" title="Minimize" onClick={() => nav('/home')}>
              <Icon name="chevronDown" />
            </button>
          )}
          <div className={'whdr-mid ' + stylex.props(componentStyles.whdrMid).className}>
            <div className={'whdr-name ' + stylex.props(styles.whdrName).className}>{A.name}</div>
            <div className="sub">
              {A.backfill || editing ? (
                fmtDate(A.d, true)
              ) : (
                <>
                  {paused && (
                    <span className={'whdr-paused ' + stylex.props(styles.whdrPaused).className}>Paused </span>
                  )}
                  <Elapsed start={A.start ?? 0} pausedAt={A.pausedAt} />
                </>
              )}{' '}
              · {`${done + '/' + total} sets`}
            </div>
            {gymShown &&
              (gymSwitchable ? (
                <button type="button" className="whdr-gym" onClick={openGymMenu} aria-label={`Gym: ${gymShown}`}>
                  <Icon name="house" />
                  {gymShown}
                </button>
              ) : (
                <span className="whdr-gym">
                  <Icon name="house" />
                  {gymShown}
                </span>
              ))}
          </div>
          {!chipRow && sessionMap}
          <button
            className="iconbtn"
            data-tour="workout-more"
            aria-label="Workout options"
            title="Workout options"
            onClick={openViewMenu}
          >
            <Icon name="more" />
          </button>
          <button
            className="btn primary pill whdr-finish"
            data-tour="finish"
            aria-label={editing ? 'Save changes' : undefined}
            onClick={() => (editing ? finishWorkout() : finishWorkoutSheet({ onDiscard: discardWorkout }))}
          >
            {editing ? 'Save' : 'Finish'}
          </button>
        </div>
        {/* The volume so far rides at the end of the progress bar (#774): one line that never wraps,
        so a growing number cannot reflow the header the way a third item in the line above did
        on a 320 px phone. */}
        {weighable ? (
          <div className="wprog-row">
            <div className="wprog">
              <i style={{ width: (total ? (done / total) * 100 : 0) + '%' }} />
            </div>
            <span className={'wvol ' + stylex.props(styles.wvol).className} data-session-volume>
              {fmtVol(vol, S.unit)}
            </span>
          </div>
        ) : (
          <div className="wprog">
            <i style={{ width: (total ? (done / total) * 100 : 0) + '%' }} />
          </div>
        )}
        {/* In the list the chips ride in the pinned header, so any exercise is one tap away from
        anywhere in a long stack. */}
        {listMode && chipRow}
      </div>
      {/* Paused (#976): said plainly, with the one thing to do about it. Set a set done and it resumes too. */}
      {paused && (
        <div className={'wpause ' + stylex.props(styles.wpause).className} role="status">
          <span className={'wpause-i ' + stylex.props(styles.wpauseI).className} aria-hidden="true">
            <Icon name="pause" />
          </span>
          <div className={'wpause-m ' + stylex.props(styles.wpauseM).className}>
            <div className={'wpause-t ' + stylex.props(styles.wpauseT).className}>Workout paused</div>
            <div className="small muted">The clock and the rest wait for you.</div>
          </div>
          <Button variant="primary" size="sm" icon="play" onClick={togglePause} style={{ width: 'auto', flex: 'none' }}>
            Resume
          </Button>
        </div>
      )}
      {editing && <p className="muted small">Editing a saved workout. Date and duration stay unchanged.</p>}
      {A.backfill && (
        <div className="muted small" style={{ marginBottom: 8 }}>
          Logging a past workout, so no rest timers.
        </div>
      )}
      {/* A note pinned at this gym for every workout here (journal → Pin at a gym): the locker code, "squat rack 3 wobbles". */}
      {sessionPin && (
        <div className="exnote gym-pin wk-gym-pin" role="note">
          <Icon name="mapPin" style={{ fontSize: 'var(--fs-footnote)', marginInlineEnd: 5, verticalAlign: '-2px' }} />
          <b>{sessionPin.gym.name || 'My gym'}:</b> {sessionPin.text}
        </div>
      )}
    </>
  )
}
