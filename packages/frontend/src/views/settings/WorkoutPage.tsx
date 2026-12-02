import type { WorkoutView } from '../../lib/domain-types.ts'
import { warmupAutoOf } from '../../lib/warmup-ramp.ts'
import { Section, Row, SelectRow, Switch, Segmented } from '../../components/ui.tsx'
import { SolidIsland } from '../../shell/SolidIsland.tsx'
import { SOLID_SETTINGS_PAGES } from '../settings-solid-pages.solid.tsx'
import { WorkoutLogging } from './WorkoutLogging.tsx'
import type { ModuleOn, ProfileProps } from './page-props.ts'

interface WorkoutPageProps extends ProfileProps {
  on: ModuleOn
  layout: WorkoutView
  wakeOK: boolean
  open: (id: string) => void
}
// Settings → Workout.
export function WorkoutPage({ S, update, on, layout, wakeOK, open }: WorkoutPageProps) {
  return (
    <>
      {/* Warm-ups that build themselves from the work weight (#156, lib/warmup-ramp.js). Off by
          default, so nothing changes until someone asks; an exercise can still pick Auto, its own
          rows or none in its settings, and one with its own number of ramp sets keeps them. */}
      {on('plates') && (
        <Section
          title="Warm-ups"
          footer="Built from your work weight and rounded to this gym’s plates and dumbbells. An exercise can pick its own in its settings."
        >
          <SelectRow
            icon="sunrise"
            iconTint="var(--orange)"
            title="Automatic warm-ups"
            value={warmupAutoOf(S)}
            onChange={(v) =>
              update((s) => {
                s.warmupAuto = v
              })
            }
            options={[
              { value: 'off', label: 'Off', subtitle: 'Only the warm-ups you plan yourself.' },
              {
                value: 'compounds',
                label: 'Compound lifts',
                subtitle: 'Squats, presses, rows and friends get a ramp. Curls and raises start cold.',
              },
              {
                value: 'all',
                label: 'Every loaded lift',
                subtitle: 'Heavy lifts get more rungs, light ones one or none.',
              },
            ]}
          />
        </Section>
      )}
      <SolidIsland view={SOLID_SETTINGS_PAGES.rest} />
      <WorkoutLogging S={S} update={update} on={on} layout={layout} />
      <Section title="Before and during">
        {/* #930: the Start button starts today's plan in one tap (the default), or asks which
            workout every time. A long press on it always asks. */}
        <Row
          icon="play"
          iconTint="var(--green)"
          title="Start button"
          subtitle="A long press on Start always lets you pick."
        >
          <Segmented
            className="seg-inline"
            options={[
              { value: 'today', label: 'Today’s plan' },
              { value: 'ask', label: 'Let me pick' },
            ]}
            value={S.startPick === 'ask' ? 'ask' : 'today'}
            onChange={(v) =>
              update((s) => {
                if (v === 'ask') s.startPick = 'ask'
                else delete s.startPick
              })
            }
          />
        </Row>
        {/* #976: a planned session opens on what it holds, with Start at its foot. */}
        <Row
          icon="list"
          iconTint="var(--blue)"
          title="Preview before starting"
          subtitle="See the exercises and weights first, then tap Start."
        >
          <Switch
            aria-label="Preview before starting"
            checked={S.previewStart === true}
            onChange={(v) =>
              update((s) => {
                if (v) s.previewStart = true
                else delete s.previewStart
              })
            }
          />
        </Row>
        {/* The quick weigh-in that opens on Start (sheets.tsx startFlow, issue #137); off skips
            straight to the session. Home and Stats still log weight by hand. */}
        {on('body') && (
          <Row
            icon="scale"
            iconTint="var(--green)"
            title="Weigh in before workouts"
            subtitle="Asks for your body weight when a workout starts. Off starts the session straight away."
          >
            <Switch
              checked={S.weighIn !== false}
              onChange={(v) =>
                update((s) => {
                  s.weighIn = v
                })
              }
            />
          </Row>
        )}
        {/* The daily-form check-in (v1.4.5, lib/daily-form.js): asked once on its own, then this. */}
        {on('health') && (
          <Row
            icon="moon"
            iconTint="var(--indigo)"
            title="Daily check-in"
            subtitle="Sleep, energy, soreness and stress in four taps before you train. On a rough day it offers to go lighter."
          >
            <Switch
              aria-label="Daily check-in"
              checked={S.dailyForm === true}
              onChange={(v) =>
                update((s) => {
                  s.dailyForm = v
                })
              }
            />
          </Row>
        )}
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
        {/* 'full'/'mini' is also what the tap-toggle on the workout animation writes; 'off' hides
            workout media entirely (library, detail sheet and picker thumbs are unaffected).
            Legacy/unknown values read as 'full'. */}
        <Row icon="image" iconTint="var(--teal)" title="Exercise animations">
          <Segmented
            className="seg-inline"
            options={[
              { value: 'full', label: 'Full' },
              { value: 'mini', label: 'Small' },
              { value: 'off', label: 'Hidden' },
            ]}
            value={S.gifSize === 'mini' || S.gifSize === 'off' ? S.gifSize : 'full'}
            onChange={(v) =>
              update((s) => {
                s.gifSize = v
              })
            }
          />
        </Row>
      </Section>
      <Section>
        <Row
          icon="wrench"
          iconTint="var(--grey)"
          title="Fine-tuning"
          subtitle="Buttons, timed sets"
          accessory="chevron"
          onClick={() => open('advanced')}
        />
      </Section>
    </>
  )
}
