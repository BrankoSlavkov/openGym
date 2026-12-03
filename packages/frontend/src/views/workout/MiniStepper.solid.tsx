/** @jsxImportSource @solidjs/web */
// A smaller stepper for a drop's weight/reps or a burst's reps, in Solid (MiniStepper.tsx is the
// React one): editing what the plan (or a live "+ Drop"/"+ Burst" tap) already put on the row.
// `say(what)` names it for a screen reader: say() is "Set 2: Drop 1: Reps", say('Decrease')
// "Set 2: Drop 1: Reps: Decrease", with the exercise after it where several are on screen (P4).
import Icon from '../../components/Icon.solid.tsx'
import { NumberField } from '../../components/ui.solid.ts'
import { miniStep } from './set-cells.ts'

export default function MiniStepper(props: {
  value: number | undefined
  step: number
  dec: boolean
  onChange: (v: number) => void
  snapWeightStep?: boolean
  say?: (x?: string) => string | undefined
  stepLoad: (v: number | undefined, step: number, dir: number) => number
}) {
  const say = (x?: string) => (props.say ? props.say(x) : x)
  const step = (dir: number) =>
    props.onChange(miniStep(props.value, props.step, dir, !!props.snapWeightStep, props.stepLoad))
  return (
    <div class="stp mini" role="group" aria-label={say() || undefined}>
      <button aria-label={say('Decrease')} onClick={() => step(-1)}>
        <Icon name="minus" />
      </button>
      <span class="val">
        <NumberField
          decimal={props.dec}
          value={props.value ?? ''}
          onChange={(v) => props.onChange(v)}
          aria-label={say() || undefined}
        />
      </span>
      <button aria-label={say('Increase')} onClick={() => step(1)}>
        <Icon name="plus" />
      </button>
    </div>
  )
}
