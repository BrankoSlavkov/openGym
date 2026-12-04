// The reps of a set, a side, a drop or a burst on the Focus card.
import type { Focus } from './create-focus.ts'
import FocusStepper from './FocusStepper.tsx'

export default function RepsStepper(props: {
  f: Focus
  value: number
  disabled: boolean
  extra?: boolean
  onChange: (value: number) => void
}) {
  return <FocusStepper {...props} label="Reps" ariaLabel="reps" step={1} decimal={false} />
}
