/** @jsxImportSource @solidjs/web */
import { isOn } from '../../lib/modules.ts'
import { Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { wakeLockSupported } from '../../lib/wakelock.ts'
import { nav } from '../../lib/nav.ts'
import { warmupAutoOf } from '../../lib/warmup-ramp.ts'
import { Section, Row, SelectRow, Switch, Segmented } from '../../components/ui.solid.ts'
import RestSection from './RestSection.solid.tsx'
import WorkoutLogging from './WorkoutLogging.solid.tsx'

// Settings → Workout.
export default function WorkoutPage() {
  const dailyForm = useStore.select((s) => s.S.dailyForm)
  const gifSize = useStore.select((s) => s.S.gifSize)
  const keepAwake = useStore.select((s) => s.S.keepAwake)
  const previewStart = useStore.select((s) => s.S.previewStart)
  const startPick = useStore.select((s) => s.S.startPick)
  const weighIn = useStore.select((s) => s.S.weighIn)
  const warmup = useStore.select(({ S }) => warmupAutoOf(S))
  const modules = useStore.select((s) => s.S.modules)
  const update = useStore.getState().update
  const wakeOK = wakeLockSupported()
  return (
    <>
      {/* Warm-ups that build themselves from the work weight (#156, lib/warmup-ramp.js). Off by
          default, so nothing changes until someone asks; an exercise can still pick Auto, its own
          rows or none in its settings, and one with its own number of ramp sets keeps them. */}
      <Show when={isOn({ modules: modules() }, 'plates')}>
        <Section
          title="Warm-ups"
          footer="Built from your work weight and rounded to this gym’s plates and dumbbells. An exercise can pick its own in its settings."
        >
          <SelectRow
            icon="sunrise"
            iconTint="var(--orange)"
            title="Automatic warm-ups"
            value={warmup()}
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
      </Show>
      <RestSection />
      <WorkoutLogging />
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
            class="seg-inline"
            options={[
              { value: 'today', label: 'Today’s plan' },
              { value: 'ask', label: 'Let me pick' },
            ]}
            value={startPick() === 'ask' ? 'ask' : 'today'}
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
            checked={previewStart() === true}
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
        <Show when={isOn({ modules: modules() }, 'body')}>
          <Row
            icon="scale"
            iconTint="var(--green)"
            title="Weigh in before workouts"
            subtitle="Asks for your body weight when a workout starts. Off starts the session straight away."
          >
            <Switch
              checked={weighIn() !== false}
              onChange={(v) =>
                update((s) => {
                  s.weighIn = v
                })
              }
            />
          </Row>
        </Show>
        {/* The daily-form check-in (v1.4.5, lib/daily-form.js): asked once on its own, then this. */}
        <Show when={isOn({ modules: modules() }, 'health')}>
          <Row
            icon="moon"
            iconTint="var(--indigo)"
            title="Daily check-in"
            subtitle="Sleep, energy, soreness and stress in four taps before you train. On a rough day it offers to go lighter."
          >
            <Switch
              aria-label="Daily check-in"
              checked={dailyForm() === true}
              onChange={(v) =>
                update((s) => {
                  s.dailyForm = v
                })
              }
            />
          </Row>
        </Show>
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
            checked={wakeOK && keepAwake() !== false}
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
            class="seg-inline"
            options={[
              { value: 'full', label: 'Full' },
              { value: 'mini', label: 'Small' },
              { value: 'off', label: 'Hidden' },
            ]}
            value={gifSize() === 'mini' || gifSize() === 'off' ? gifSize() : 'full'}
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
          onClick={() => nav('/settings/advanced')}
        />
      </Section>
    </>
  )
}
