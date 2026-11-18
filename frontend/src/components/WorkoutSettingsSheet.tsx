// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { effortOf } from '../lib/history.ts'
import { workoutControls } from '../lib/workout-controls.ts'
import { unlock, vibrateSupported, appleTouchDevice } from '../lib/sound.ts'
import { wakeLockSupported } from '../lib/wakelock.ts'

import { closeThenNav } from '../lib/nav.ts'
import { REST_MAX, fmtRest } from '../lib/duration.ts'
import { durationSheet } from './DurationWheel.tsx'
import { Section, Row, Switch, Segmented, Button } from './ui.tsx'

// The settings people touch at the gym, without leaving the workout (v1.3.11, opened from the
// workout's ⋯ → Workout settings). Every row writes the same S.* field as Settings → Workout and
// Settings → Timer alerts, so a change here sticks for the next session too; nothing in it is
// for this session only. The one exception to "same as Settings" is Layout: the running session
// may carry its own layout from the ⋯ menu (S.active.workoutView), and choosing one here clears
// that, or the saved choice would not show until the next workout.
export function WorkoutSettings({ close }) {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const canVibrate = vibrateSupported()
  const iPhone = appleTouchDevice()
  const wakeOK = wakeLockSupported()
  const layout = ['list', 'compact'].includes(S.active?.workoutView || S.workoutView)
    ? S.active?.workoutView || S.workoutView
    : 'cards'
  const gif = S.gifSize === 'mini' || S.gifSize === 'off' ? S.gifSize : 'full'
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
          onClick={() =>
            durationSheet({
              title: 'Rest timer',
              value: S.restSec,
              max: REST_MAX,
              off: 'Off',
              footer: 'Scroll to 0:00 to turn the rest timer off.',
              onDone: (v) =>
                update((s) => {
                  s.restSec = v
                }),
            })
          }
        />
        <Row icon="speaker" iconTint="var(--pink)" title="Play a sound">
          {/* A tap: unlock the audio now so a rest ending before the next tick can sound (iOS, #152). */}
          <Switch
            checked={!!S.sound}
            onChange={(v) => {
              if (v) unlock(true)
              update((s) => {
                s.sound = v
              })
            }}
          />
        </Row>
        <Row
          icon="vibrate"
          iconTint="var(--indigo)"
          title="Vibrate"
          className={canVibrate ? '' : 'dis'}
          subtitle={canVibrate ? null : iPhone ? 'Not on iPhone' : 'Not supported in this browser.'}
        >
          <Switch
            checked={canVibrate && S.vibrate !== false}
            disabled={!canVibrate}
            onChange={(v) =>
              update((s) => {
                s.vibrate = v
              })
            }
          />
        </Row>
        <Row icon="sun" iconTint="var(--yellow)" title="Flash the screen">
          <Switch
            checked={!!S.timerFlash}
            onChange={(v) =>
              update((s) => {
                s.timerFlash = v
              })
            }
          />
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
          <Switch
            checked={wakeOK && S.keepAwake !== false}
            disabled={!wakeOK}
            onChange={(v) =>
              update((s) => {
                s.keepAwake = v
              })
            }
          />
        </Row>
      </Section>
      <Section>
        <Row icon="layout" iconTint="var(--blue)" title="Layout">
          <Segmented
            className="seg-inline"
            options={[
              { value: 'cards', label: 'Cards' },
              { value: 'list', label: 'List' },
              { value: 'compact', label: 'Compact' },
            ]}
            value={layout}
            onChange={(v) =>
              update((s) => {
                s.workoutView = v
                if (s.active) delete s.active.workoutView
              })
            }
          />
        </Row>
        <Row icon="gauge" iconTint="var(--purple)" title="Effort per set">
          <Segmented
            className="seg-inline"
            options={[
              { value: 'none', label: 'Off' },
              { value: 'rir', label: 'RIR' },
              { value: 'rpe', label: 'RPE' },
            ]}
            value={effortOf(S)}
            onChange={(v) =>
              update((s) => {
                s.effort = v
                delete s.showRir
              })
            }
          />
        </Row>
        <Row
          icon="swap"
          iconTint="var(--indigo)"
          title="Swipe actions"
          subtitle="Sets, routines and the loop: left removes, right copies"
        >
          <Switch
            aria-label="Swipe actions"
            checked={workoutControls(S).swipeSets}
            onChange={(v) =>
              update((s) => {
                s.wc = { ...workoutControls(s), swipeSets: v }
              })
            }
          />
        </Row>
        <Row icon="image" iconTint="var(--teal)" title="Exercise animations">
          <Segmented
            className="seg-inline"
            options={[
              { value: 'full', label: 'Full' },
              { value: 'mini', label: 'Small' },
              { value: 'off', label: 'Hidden' },
            ]}
            value={gif}
            onChange={(v) =>
              update((s) => {
                s.gifSize = v
              })
            }
          />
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
