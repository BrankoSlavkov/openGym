import Icon from '../../components/Icon.tsx'
import { NumberField } from '../../components/ui.tsx'
import { miniStep } from './set-cells.ts'

// A smaller stepper for a drop's weight/reps or a burst's reps — editing what the plan (or a
// live "+ Drop"/"+ Burst" tap) already put on the row, not typing into a fresh field.
// `say(what)` names it for a screen reader: say() is "Set 2: Drop 1: Reps", say('Decrease')
// "Set 2: Drop 1: Reps: Decrease", with the exercise after it where several are on screen (P4).
export default function MiniStepper({
  value,
  step,
  dec,
  onChange,
  snapWeightStep = false,
  say = (x) => x,
  stepLoad,
}: {
  value: number | undefined
  step: number
  dec: boolean
  onChange: (v: number) => void
  snapWeightStep?: boolean
  say?: (x?: string) => string | undefined
  stepLoad: (v: number | undefined, step: number, dir: number) => number
}) {
  return (
    <div className="stp mini" role="group" aria-label={say() || undefined}>
      <button
        aria-label={say('Decrease')}
        onClick={() => onChange(miniStep(value, step, -1, snapWeightStep, stepLoad))}
      >
        <Icon name="minus" />
      </button>
      <span className="val">
        <NumberField decimal={dec} value={value ?? ''} onChange={onChange} aria-label={say() || undefined} />
      </span>
      <button aria-label={say('Increase')} onClick={() => onChange(miniStep(value, step, 1, snapWeightStep, stepLoad))}>
        <Icon name="plus" />
      </button>
    </div>
  )
}

/** The call the set rows make (`miniStepper(value, step, dec, onChange, snap, say)`), bound to the
 *  block's weight steps. */
export const miniStepperFor =
  (stepLoad: (v: number | undefined, step: number, dir: number) => number) =>
  (
    value: number | undefined,
    step: number,
    dec: boolean,
    onChange: (v: number) => void,
    snapWeightStep?: boolean,
    say?: (x?: string) => string | undefined,
  ) => (
    <MiniStepper
      value={value}
      step={step}
      dec={dec}
      onChange={onChange}
      snapWeightStep={snapWeightStep}
      say={say}
      stepLoad={stepLoad}
    />
  )
