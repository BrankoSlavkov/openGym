/** @jsxImportSource @solidjs/web */
// The exercise config sheet's rests (migration-plan.md, B7): after each set (issue #10), before the
// next exercise (D#487), between warm-ups and between sides, and whether holds start by themselves.
// Outside every mode branch because a heavy triple, a plank and a cardio interval all rest; they just
// do not all want the same break.
import { createMemo, Show } from 'solid-js'
import { fmtRest, restWheelValue } from '../../../lib/duration.ts'
import { ownExerciseRest } from '../../../lib/supersetFlow.ts'
import { SelectRow } from '../../ui/select.solid.tsx'
import type { ExConfigModel } from './create-ex-config.solid.ts'
import RestChoiceRow from './RestChoiceRow.solid.tsx'

const Note = (props: { text: string }) => (
  <div class="small dim" style={{ 'margin-bottom': '18px' }}>
    {props.text}
  </div>
)

/** "Default (2:00)" for a profile setting, else like the work sets. */
const likeAll = (all: number | null) =>
  all === null ? 'Like the work sets' : `Default (${all > 0 ? fmtRest(all) : 'No timer'})`

export default function RestRows(props: { m: ExConfigModel }) {
  const m = props.m
  // No warm-up rest of its own: the profile's (Settings > Workout) when it has one, else the work rest.
  const warmAll = createMemo(() => (typeof m.st().warmupRestSec === 'number' ? (m.st().warmupRestSec ?? null) : null))
  // And the rest into the next exercise (D#487): the profile's, else like the work sets.
  const nextAll = createMemo(() => (typeof m.st().nextRestSec === 'number' ? (m.st().nextRestSec ?? null) : null))
  // A hold's switch-sides pause when it has none of its own (Workout.tsx SWITCH_SIDES_SEC).
  const sideDefault = `Default (${fmtRest(10)})`
  const autoHold = () => {
    const v = m.c().autoHold
    return v === true ? 'on' : v === false ? 'off' : 'default'
  }
  return (
    <>
      {/* No rest of its own: the default rest timer's, which may itself be off. */}
      <RestChoiceRow
        m={m}
        keys={{ sec: 'restSec', off: 'restOff' }}
        icon="timer"
        tint="var(--orange)"
        title="Rest for this exercise"
        defaultLabel={`Default (${fmtRest(m.st().restSec)})`}
        timeFirst
        wheel={(c) => restWheelValue(c.restSec, c.restOff === true ? 0 : m.st().restSec)}
      />
      <Note text="Rest after each set of this exercise. No timer means no countdown, you go when you’re ready." />
      <RestChoiceRow
        m={m}
        keys={{ sec: 'nextRestSec', off: 'nextRestOff' }}
        icon="timer"
        tint="var(--teal)"
        title="Rest before the next exercise"
        defaultLabel={likeAll(nextAll())}
        wheel={(c) => {
          const all = nextAll()
          return c.nextRestSec != null && c.nextRestSec > 0 ? c.nextRestSec : all != null && all > 0 ? all : 120
        }}
      />
      <Note text="The break after this exercise’s last set, to change machines before the next one." />
      {/* The warm-ups' own rest. The last warm-up still rests the full work rest before the first work set. */}
      <Show when={!m.cardio()}>
        <RestChoiceRow
          m={m}
          keys={{ sec: 'warmupRestSec', off: 'warmupRestOff' }}
          icon="timer"
          tint="var(--yellow)"
          title="Rest between warm-ups"
          defaultLabel={likeAll(warmAll())}
          // What a warm-up rests without one of its own (#735): the profile's, else the work sets'.
          wheel={(c) => {
            const all = warmAll()
            return restWheelValue(c.warmupRestSec, all !== null ? all : (ownExerciseRest(c) ?? m.st().restSec))
          }}
        />
        <Note text="Warm-ups are light, so they can rest less, or not at all. The last one still gets the full rest before your first work set." />
      </Show>
      {/* The break between the two sides of a per-side set. Without one: none for reps, the short
        switch pause for a hold. A hold gets the three choices to turn its 10 s switch off (#636). */}
      <Show when={!m.cardio() && m.perSide()}>
        <RestChoiceRow
          m={m}
          keys={{ sec: 'sideRestSec', off: 'sideRestOff' }}
          icon="sides"
          tint="var(--blue)"
          title="Rest between sides"
          defaultLabel={sideDefault}
          direct={m.mode() !== 'time'}
          wheel={(c) => (c.sideRestSec != null && c.sideRestSec > 0 ? c.sideRestSec : m.mode() === 'time' ? 10 : 0)}
        />
        <Note text="A breather after one side, before the other. The full rest comes once both sides are done." />
      </Show>
      {/* Holds that start by themselves (Settings → Workout): as Settings says, or always on or off
        for this exercise (a plank yes, a dead hang you want to chalk up for, no). */}
      <Show when={!m.cardio() && m.mode() === 'time'}>
        <div class="sect-b" style={{ 'margin-bottom': '18px' }}>
          <SelectRow
            icon="stopwatch"
            iconTint="var(--orange)"
            title="Holds start by themselves"
            sheetTitle="Holds start by themselves"
            value={autoHold()}
            onChange={(v) =>
              m.setC((x) => {
                const { autoHold: _a, ...rest } = x
                return v === 'on' ? { ...rest, autoHold: true } : v === 'off' ? { ...rest, autoHold: false } : rest
              })
            }
            options={[
              { value: 'default', label: 'As in Settings' },
              { value: 'on', label: 'On' },
              { value: 'off', label: 'Off' },
            ]}
          />
        </div>
      </Show>
    </>
  )
}
