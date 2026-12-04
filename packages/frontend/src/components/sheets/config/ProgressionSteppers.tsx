/** @jsxImportSource @solidjs/web */
// The progression rule's numbers (migration-plan.md, B7; part of ProgressionFields): the step, the rep
// range a double or triple progression climbs, triple's set ceiling, the Epley deload and the shorter
// rests' floor. Double progression on a weighted exercise fills this row with four steppers;
// `cfgrow-4` lets it wrap into two pairs on phones, where four abreast left the inputs a few px wide.
import { Show } from 'solid-js'
import { nextStep } from '../../../lib/weight-step.ts'
import { DENSITY_FLOOR } from '../../../lib/progression.ts'
import type { normalizeRepRange } from '../../../lib/rep-range.ts'
import type { ExerciseMode, ProgressionPolicy, WeightUnit } from '../../../lib/domain-types.ts'
import Stepper from '../../Stepper.solid.tsx'
import { climbsRange, type ConfigDraft, type SetDraft, setsMaxOf } from './progression-core.ts'

export default function ProgressionSteppers(props: {
  mode: ExerciseMode
  c: ConfigDraft
  setC: SetDraft
  unit: WeightUnit | undefined
  active: ProgressionPolicy
  inc: number
  invalid: boolean
  weightless: boolean
  epleyEligible: boolean
  stride: number
  range: ReturnType<typeof normalizeRepRange> | null
}) {
  // What is typed is shown as typed, 0 for an emptied field included: shown as the default 90
  // instead, the field could not be emptied to type a new percentage.
  const deloadPercent = () =>
    Math.round(
      (props.c.deloadFactor != null && Number.isFinite(Number(props.c.deloadFactor))
        ? Number(props.c.deloadFactor)
        : 0.9) * 100,
    )
  return (
    <div
      class={
        'row cfgrow' +
        ((props.active === 'double' && props.epleyEligible) || props.active === 'triple' ? ' cfgrow-4' : '')
      }
      style={{ 'margin-bottom': '18px' }}
    >
      <Show when={!props.weightless}>
        <Stepper
          label={props.mode === 'time' ? 'Step (seconds)' : `Step (${props.unit})`}
          value={props.inc}
          step={props.mode === 'time' ? 5 : 1.25}
          decimal={props.mode !== 'time'}
          invalid={props.invalid}
          class={props.invalid ? 'invalid' : ''}
          onStep={(v, s, dir) => (props.mode === 'time' ? v + s * dir : nextStep(v, dir, props.unit))}
          onChange={(v) => props.setC((x) => ({ ...x, inc: v }))}
        />
      </Show>
      <Show when={climbsRange(props.active)}>
        {/* The draft stays as typed: normalising on every keystroke turned "12" into 92 (the
          "1" was pulled above the lower bound first). Save and the engine normalise anyway. */}
        <Stepper
          label="Reps from"
          value={props.c.repsMin ?? props.range?.repsMin ?? null}
          step={props.stride}
          decimal={false}
          onChange={(v) => props.setC((x) => ({ ...x, repsMin: v }))}
        />
        <Stepper
          label="Reps up to"
          value={props.c.reps ?? props.range?.reps ?? null}
          step={props.stride}
          decimal={false}
          onChange={(v) => props.setC((x) => ({ ...x, reps: v }))}
        />
      </Show>
      {/* Where triple progression stops adding sets; the Sets above are where it starts. */}
      <Show when={props.active === 'triple'}>
        <Stepper
          label="Sets up to"
          value={props.c.setsMax ?? setsMaxOf(props.c)}
          step={1}
          decimal={false}
          onChange={(v) => props.setC((x) => ({ ...x, setsMax: v }))}
        />
      </Show>
      <Show when={props.epleyEligible}>
        <Stepper
          label="Deload 1RM (%)"
          value={deloadPercent()}
          step={5}
          min={50}
          max={95}
          decimal={false}
          onChange={(v) => props.setC((x) => ({ ...x, deloadFactor: Number(v) / 100 }))}
        />
      </Show>
      {/* Shorter rests stop at this floor; the start is the exercise's own rest (or the default). */}
      <Show when={props.active === 'density'}>
        <Stepper
          label="Rest down to (s)"
          value={props.c.restMin ?? DENSITY_FLOOR}
          step={15}
          min={15}
          max={600}
          decimal={false}
          onChange={(v) => props.setC((x) => ({ ...x, restMin: v }))}
        />
      </Show>
    </div>
  )
}
