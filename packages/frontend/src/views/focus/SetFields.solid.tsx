/** @jsxImportSource @solidjs/web */
// The numbers of the set on screen in the Solid Focus view, by how the exercise is logged. A
// per-side set has SideFields instead.
import { createMemo, Match, Show, Switch } from 'solid-js'
import Button from '../../components/Button.solid.tsx'
import { cardioCol, clampIncline, clampLevel, INCLINE_MAX, INCLINE_STEP, LEVEL_MAX } from '../../lib/incline.ts'
import { fromSpeed, speedUnitOf, toSpeed } from '../../lib/speed.ts'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../FocusView.styles.ts'
import type { Focus } from './create-focus.solid.ts'
import FocusStepper from './FocusStepper.solid.tsx'
import LoadStepper from './LoadStepper.solid.tsx'
import RepsStepper from './RepsStepper.solid.tsx'

function CardioFields(props: { f: Focus }) {
  const f = props.f
  const speedUnit = createMemo(() => speedUnitOf(f.S()))
  const col = createMemo(() => cardioCol(f.ex(), f.entry().sets))
  return (
    <>
      <FocusStepper
        f={f}
        label="Duration (min)"
        ariaLabel="duration"
        value={f.set().min || 0}
        step={1}
        decimal={false}
        disabled={f.readOnly()}
        onChange={(value) => f.setField('min', value)}
      />
      {/* Stored in km/h, shown and typed in the profile's speed unit, as on every other cardio
          input (lib/speed.js). */}
      <FocusStepper
        f={f}
        label={speedUnit() === 'mph' ? 'Speed (mph)' : 'Speed (km/h)'}
        ariaLabel="speed"
        value={toSpeed(f.set().speed || 0, speedUnit())}
        step={0.5}
        disabled={f.readOnly()}
        onChange={(value) => f.setField('speed', fromSpeed(value, speedUnit()))}
      />
      {/* The treadmill's grade, where the exercise has one (lib/incline.js). */}
      <Show when={col() === 'incline'}>
        <FocusStepper
          f={f}
          label="Incline (%)"
          ariaLabel="incline"
          value={f.set().incline || 0}
          step={INCLINE_STEP}
          max={INCLINE_MAX}
          disabled={f.readOnly()}
          onChange={(value) => f.setField('incline', clampIncline(value))}
        />
      </Show>
      {/* A bike's, a rower's or a cross trainer's resistance level instead. */}
      <Show when={col() === 'level'}>
        <FocusStepper
          f={f}
          label="Level"
          ariaLabel="level"
          value={f.set().level || 0}
          step={1}
          decimal={false}
          max={LEVEL_MAX}
          disabled={f.readOnly()}
          onChange={(value) => f.setField('level', clampLevel(value))}
        />
      </Show>
    </>
  )
}

function Hold(props: { f: Focus }) {
  const f = props.f
  return (
    <div {...sx(null, x.timed)}>
      <strong {...sx(null, f.readOnly() && x.numDim)}>{`${f.set().sec || f.entry().target?.sec || 45}s hold`}</strong>
      <Button
        class={sx(null, x.timedBtn).class}
        icon="play"
        aria-label="Start set"
        disabled={f.readOnly() || f.props.busy}
        onClick={() => f.act().startHold()}
      >
        Start
      </Button>
    </div>
  )
}

export default function SetFields(props: { f: Focus }) {
  const f = props.f
  return (
    <Show when={f.mode() !== 'cardio'} fallback={<CardioFields f={f} />}>
      <LoadStepper
        f={f}
        label={`Load (${f.unit()})`}
        value={f.set().w || 0}
        disabled={f.readOnly()}
        onChange={(value) => f.setField('w', value)}
      />
      <Switch
        fallback={
          <RepsStepper
            f={f}
            value={f.set().r || 0}
            disabled={f.readOnly()}
            onChange={(value) => f.setField('r', value)}
          />
        }
      >
        <Match when={f.mode() === 'time'}>
          <Hold f={f} />
        </Match>
        <Match when={f.mode() === 'distance'}>
          <FocusStepper
            f={f}
            label="Metres"
            ariaLabel="metres"
            value={f.set().m || 0}
            step={5}
            decimal={false}
            disabled={f.readOnly()}
            onChange={(value) => f.setField('m', value)}
          />
        </Match>
      </Switch>
    </Show>
  )
}
