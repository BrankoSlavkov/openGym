// The load, in the exercise's unit, stepped by its increment or over the weights you own.
import type { Focus } from './create-focus.ts'
import FocusStepper from './FocusStepper.tsx'

export default function LoadStepper(props: {
  f: Focus
  label: string
  value: number
  disabled: boolean
  extra?: boolean
  onChange: (value: number) => void
}) {
  return (
    <FocusStepper
      {...props}
      ariaLabel="load"
      step={props.f.loadStep()}
      onStep={(v, step, dir) => props.f.stepLoad(v, step, dir)}
    />
  )
}
