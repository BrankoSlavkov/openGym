/** @jsxImportSource @solidjs/web */
// The settings people touch at the gym, without leaving the workout (v1.3.11, the workout's ⋯ →
// Workout settings), in Solid (migration-plan.md, E1; the React sheet, WorkoutSettingsSheet.tsx,
// stays for the React workout until E3). Every row writes the same S.* field as Settings, so a
// change here sticks for the next session too; the reads and writes are
// workout-pieces/workout-settings-core.ts.
import { createMemo } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { effortOf } from '../lib/history.ts'
import { workoutControls } from '../lib/workout-controls.ts'
import { vibrateSupported, appleTouchDevice } from '../lib/sound.ts'
import { wakeLockSupported } from '../lib/wakelock.ts'
import { closeThenNav } from '../lib/nav.ts'
import { fmtRest } from '../lib/duration.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { Button, Row, Section, Segmented, Switch } from './ui.solid.ts'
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

export function WorkoutSettings(props: { close: () => void }) {
  const S = useStore.select((s) => s.S)
  // What the browser can do does not change while the sheet is open.
  const canVibrate = vibrateSupported()
  const iPhone = appleTouchDevice()
  const wakeOK = wakeLockSupported()
  const layout = createMemo(() => wsLayout(S()))
  const effort = createMemo(() => effortOf(S()))
  const gif = createMemo(() => wsGif(S()))
  const swipeSets = createMemo(() => workoutControls(S()).swipeSets)
  return (
    <div class="ws-sheet">
      <div class="row between" style={{ 'margin-bottom': '2px' }}>
        <h3 style={{ margin: 0 }}>Workout settings</h3>
        <Button size="sm" variant="ghost" onClick={() => props.close()}>
          Done
        </Button>
      </div>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Changes stick for your next workouts too.
      </div>
      <Section>
        <Row
          icon="timer"
          iconTint="var(--orange)"
          title="Rest timer"
          value={fmtRest(S().restSec)}
          accessory="chevron"
          onClick={() => pickRest(S().restSec)}
        />
        <Row icon="speaker" iconTint="var(--pink)" title="Play a sound">
          <Switch checked={!!S().sound} onChange={setSound} />
        </Row>
        <Row
          icon="vibrate"
          iconTint="var(--indigo)"
          title="Vibrate"
          class={canVibrate ? '' : 'dis'}
          subtitle={canVibrate ? undefined : iPhone ? 'Not on iPhone' : 'Not supported in this browser.'}
        >
          <Switch checked={canVibrate && S().vibrate !== false} disabled={!canVibrate} onChange={setVibrate} />
        </Row>
        <Row icon="sun" iconTint="var(--yellow)" title="Flash the screen">
          <Switch checked={!!S().timerFlash} onChange={setTimerFlash} />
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
          <Switch checked={wakeOK && S().keepAwake !== false} disabled={!wakeOK} onChange={setKeepAwake} />
        </Row>
      </Section>
      <Section>
        <Row icon="layout" iconTint="var(--blue)" title="Layout">
          <Segmented class="seg-inline" options={LAYOUT_OPTIONS} value={layout()} onChange={setLayout} />
        </Row>
        <Row icon="gauge" iconTint="var(--purple)" title="Effort per set">
          <Segmented class="seg-inline" options={EFFORT_OPTIONS} value={effort()} onChange={setEffort} />
        </Row>
        <Row
          icon="swap"
          iconTint="var(--indigo)"
          title="Swipe actions"
          subtitle="Sets, routines and the loop: left removes, right copies"
        >
          <Switch aria-label="Swipe actions" checked={swipeSets()} onChange={setSwipeSets} />
        </Row>
        <Row icon="image" iconTint="var(--teal)" title="Exercise animations">
          <Segmented class="seg-inline" options={GIF_OPTIONS} value={gif()} onChange={setGif} />
        </Row>
      </Section>
      <Section>
        <Row
          icon="gear"
          iconTint="var(--grey)"
          title="All settings"
          accessory="chevron"
          onClick={() => closeThenNav(() => props.close(), '/settings/workout')}
        />
      </Section>
    </div>
  )
}

/** Opens the in-workout settings sheet. */
export const workoutSettingsSheet = () => openSolidSheet((close) => <WorkoutSettings close={close} />)
