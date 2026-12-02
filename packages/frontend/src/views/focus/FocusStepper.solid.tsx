/** @jsxImportSource @solidjs/web */
// A number field of the Focus card: a done or locked set greys its numbers (FocusView.styles
// numDim); one right in the set or a side sits 12px below what's above it, one in a drop or burst
// row (`extra`) takes a small label instead.
import { omit } from 'solid-js'
import Stepper, { type StepperProps } from '../../components/Stepper.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../FocusView.styles.ts'
import type { Focus } from './create-focus.solid.ts'

type FocusStepperProps = Omit<StepperProps, 'class' | 'wrapClass' | 'labelClass' | 'numClass'> & {
  f: Focus
  extra?: boolean
}

export default function FocusStepper(props: FocusStepperProps) {
  const field = omit(props, 'f', 'extra')
  return (
    <Stepper
      {...field}
      wrapClass={props.extra ? '' : sx(null, x.stepper).class}
      labelClass={props.extra ? sx(null, x.extraLabel).class : ''}
      numClass={props.f.readOnly() ? sx(null, x.numDim).class : ''}
    />
  )
}
