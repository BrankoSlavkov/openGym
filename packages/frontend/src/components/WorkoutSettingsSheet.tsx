import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { effortOf } from '../lib/history.ts'
import { workoutControls } from '../lib/workout-controls.ts'
import { vibrateSupported, appleTouchDevice } from '../lib/sound.ts'
import { wakeLockSupported } from '../lib/wakelock.ts'

import { closeThenNav } from '../lib/nav.ts'
import { fmtRest } from '../lib/duration.ts'
import { Section, Row, Switch, Segmented, Button } from './ui.tsx'
import {
  EFFORT_OPTIONS,
  GIF_OPTIONS,
  LAYOUT_OPTIONS,
  pickRest,
  setEffort,
  setGif,
  setKeepAwake,
  setLayout,
  setSound,
  setSwipeSets,
  setTimerFlash,
  setVibrate,
  wsGif,
  wsLayout,
} from './workout-pieces/workout-settings-core.ts'

// The settings people touch at the gym, without leaving the workout (v1.3.11, opened from the
// workout's ⋯ → Workout settings). Every row writes the same S.* field as Settings → Workout and
// Settings → Timer alerts, so a change here sticks for the next session too; nothing in it is
// for this session only. The one exception to "same as Settings" is Layout: the running session
// may carry its own layout from the ⋯ menu (S.active.workoutView), and choosing one here clears
// that, or the saved choice would not show until the next workout. The reads and writes are
// workout-pieces/workout-settings-core.ts, shared with WorkoutSettingsSheet.solid.tsx.
export function WorkoutSettings({ close }: { close: () => void }) {
  const S = useStore((s) => s.S)
  const canVibrate = vibrateSupported()
  const iPhone = appleTouchDevice()
  const wakeOK = wakeLockSupported()
  const allSettings = () => closeThenNav(close, '/settings/workout')
  return (
    <div className="ws-sheet">
      <div className="row between" style={{ marginBottom: 2 }}>
        <h3 style={{ margin: 0 }}>Workout settings</h3>
        <Button size="sm" variant="ghost" onClick={close}>
          Done
        </Button>
      </div>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Changes stick for your next workouts too.
      </div>
      <Section>
        <Row
          icon="timer"
          iconTint="var(--orange)"
          title="Rest timer"
          value={fmtRest(S.restSec)}
          accessory="chevron"
          onClick={() => pickRest(S.restSec)}
        />
        <Row icon="speaker" iconTint="var(--pink)" title="Play a sound">
          <Switch checked={!!S.sound} onChange={setSound} />
        </Row>
        <Row
          icon="vibrate"
          iconTint="var(--indigo)"
          title="Vibrate"
          className={canVibrate ? '' : 'dis'}
          subtitle={canVibrate ? null : iPhone ? 'Not on iPhone' : 'Not supported in this browser.'}
        >
          <Switch checked={canVibrate && S.vibrate !== false} disabled={!canVibrate} onChange={setVibrate} />
        </Row>
        <Row icon="sun" iconTint="var(--yellow)" title="Flash the screen">
          <Switch checked={!!S.timerFlash} onChange={setTimerFlash} />
        </Row>
        <Row
          icon="phoneScreen"
          iconTint="var(--yellow)"
          title="Keep screen awake"
          subtitle={
            wakeOK
              ? 'The screen stays on while a workout is running, so you don’t have to unlock your phone between sets.'
              : 'Not supported in this browser.'
          }
        >
          <Switch checked={wakeOK && S.keepAwake !== false} disabled={!wakeOK} onChange={setKeepAwake} />
        </Row>
      </Section>
      <Section>
        <Row icon="layout" iconTint="var(--blue)" title="Layout">
          <Segmented className="seg-inline" options={LAYOUT_OPTIONS} value={wsLayout(S)} onChange={setLayout} />
        </Row>
        <Row icon="gauge" iconTint="var(--purple)" title="Effort per set">
          <Segmented className="seg-inline" options={EFFORT_OPTIONS} value={effortOf(S)} onChange={setEffort} />
        </Row>
        <Row
          icon="swap"
          iconTint="var(--indigo)"
          title="Swipe actions"
          subtitle="Sets, routines and the loop: left removes, right copies"
        >
          <Switch aria-label="Swipe actions" checked={workoutControls(S).swipeSets} onChange={setSwipeSets} />
        </Row>
        <Row icon="image" iconTint="var(--teal)" title="Exercise animations">
          <Segmented className="seg-inline" options={GIF_OPTIONS} value={wsGif(S)} onChange={setGif} />
        </Row>
      </Section>
      <Section>
        <Row icon="gear" iconTint="var(--grey)" title="All settings" accessory="chevron" onClick={allSettings} />
      </Section>
    </div>
  )
}

/** Opens the in-workout settings sheet. */
export function workoutSettingsSheet() {
  return useUI.getState().openSheet((close) => <WorkoutSettings close={close} />)
}
