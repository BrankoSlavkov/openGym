/** @jsxImportSource @solidjs/web */
// The exercise config sheet's main numbers, by mode (migration-plan.md, B7): intervals, minutes,
// speed, incline and level for cardio; sets, metres and load for a carry; sets, seconds and load for
// a hold; sets, reps and weight for rep work.
import { Match, Show, Switch } from 'solid-js'
import { speedUnitOf, toSpeed, fromSpeed } from '../../../lib/speed.ts'
import {
  clampIncline,
  inclineFits,
  INCLINE_MAX,
  INCLINE_STEP,
  clampLevel,
  levelFits,
  LEVEL_MAX,
} from '../../../lib/incline.ts'
import Stepper from '../../Stepper.solid.tsx'
import { PLAN_MAX_REPS, PLAN_MAX_SETS } from './config-save.ts'
import type { ExConfigModel } from './create-ex-config.solid.ts'

function SetsStepper(props: { m: ExConfigModel; label?: string }) {
  return (
    <Stepper
      label={props.label ?? 'Sets'}
      value={props.m.c().sets ?? null}
      step={1}
      min={1}
      max={PLAN_MAX_SETS}
      decimal={false}
      onChange={(v) => props.m.setC((x) => ({ ...x, sets: v }))}
    />
  )
}

function WeightStepper(props: { m: ExConfigModel }) {
  return (
    <Stepper
      label={`Weight (${props.m.st().unit})`}
      value={props.m.c().weight ?? null}
      step={2.5}
      onChange={(v) => props.m.setC((x) => ({ ...x, weight: v }))}
    />
  )
}

function CardioFields(props: { m: ExConfigModel }) {
  const m = props.m
  const speedUnit = () => speedUnitOf(m.st())
  return (
    <>
      <Stepper
        label="Intervals"
        value={m.c().sets ?? null}
        step={1}
        decimal={false}
        onChange={(v) => m.setC((x) => ({ ...x, sets: v }))}
      />
      <Stepper
        label="Minutes"
        value={m.c().min ?? null}
        step={1}
        decimal={false}
        onChange={(v) => m.setC((x) => ({ ...x, min: v }))}
      />
      {/* Typed and stepped in the profile's unit, kept in km/h (lib/speed.ts). */}
      <Stepper
        label={speedUnit() === 'mph' ? 'Speed (mph)' : 'Speed (km/h)'}
        value={toSpeed(m.c().speed, speedUnit()) ?? null}
        step={0.5}
        onChange={(v) => m.setC((x) => ({ ...x, speed: fromSpeed(v, speedUnit()) }))}
      />
      {/* The grade it starts at, where the exercise has one (lib/incline.ts); the workout rows
        take it from here when last time had none. */}
      <Show when={inclineFits(m.ex) || (m.c().incline ?? 0) > 0}>
        <Stepper
          label="Incline (%)"
          value={m.c().incline || 0}
          step={INCLINE_STEP}
          max={INCLINE_MAX}
          onChange={(v) => m.setC((x) => ({ ...x, incline: clampIncline(v) ?? undefined }))}
        />
      </Show>
      {/* The resistance level it starts at on a bike, a rower or a cross trainer. */}
      <Show when={levelFits(m.ex) || (m.c().level ?? 0) > 0}>
        <Stepper
          label="Level"
          value={m.c().level || 0}
          step={1}
          decimal={false}
          max={LEVEL_MAX}
          onChange={(v) => m.setC((x) => ({ ...x, level: clampLevel(v) ?? undefined }))}
        />
      </Show>
    </>
  )
}

export default function MainFields(props: { m: ExConfigModel }) {
  const m = props.m
  return (
    <div class="row cfgrow" style={{ 'margin-bottom': m.mode() === 'time' ? '8px' : '18px' }}>
      <Switch>
        <Match when={m.cardio()}>
          <CardioFields m={m} />
        </Match>
        <Match when={m.mode() === 'distance'}>
          {/* A carry or a sled (Reddit, #1011): metres per set, and the load. */}
          <SetsStepper m={m} />
          <Stepper
            label="Metres"
            value={m.c().m ?? null}
            step={5}
            decimal={false}
            onChange={(v) => m.setC((x) => ({ ...x, m: v }))}
          />
          <Show when={!m.bw()}>
            <WeightStepper m={m} />
          </Show>
        </Match>
        <Match when={m.mode() === 'time'}>
          <SetsStepper m={m} />
          <Stepper
            label="Seconds"
            value={m.c().sec ?? null}
            step={5}
            decimal={false}
            onChange={(v) => m.setC((x) => ({ ...x, sec: v }))}
          />
          {/* A bodyweight hold's load is the "Added" row below — showing both put two fields on one value. */}
          <Show when={!m.bw()}>
            <WeightStepper m={m} />
          </Show>
        </Match>
        <Match when={true}>
          {/* Rest-pause always trains as exactly two rows — a warm-up at this rep count, then one
            rest-pause work set — so "Sets" has nothing left to mean and only invites a mismatch. */}
          <Show when={m.c().intensifier?.type !== 'restpause' && !m.pyramid()}>
            <SetsStepper m={m} label={m.triple() ? 'Sets from' : 'Sets'} />
          </Show>
          <Show when={!m.ranged() && !m.pyramid()}>
            <Stepper
              label="Reps"
              value={m.c().reps ?? null}
              step={m.perSide() ? 2 : 1}
              max={PLAN_MAX_REPS}
              decimal={false}
              onChange={(v) => m.setC((x) => ({ ...x, reps: v }))}
            />
          </Show>
          {/* On bodyweight work the weight stepper is the click #32 is about, so it is not here
            until there is a belt to describe — see the added-weight row below. */}
          <Show when={!m.bw() && !m.pyramid()}>
            <WeightStepper m={m} />
          </Show>
        </Match>
      </Switch>
    </div>
  )
}
