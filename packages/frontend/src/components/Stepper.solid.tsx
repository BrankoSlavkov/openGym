/** @jsxImportSource @solidjs/web */
// The − number + stepper (Solid; the React one is Stepper.tsx). `min` and `max` hold for the
// buttons at once, but for typing only once the field is left: clamped on every keystroke, a field
// emptied to type a new number snapped to the minimum (a 48 retyped as 75 saved 175).
import { merge, onCleanup, Show, type Element as SolidElement } from 'solid-js'
import { nameIn } from '../lib/a11y-name.ts'
import { cleanNum } from '../lib/format.ts'
import Icon from './Icon.solid.tsx'
import NumberField from './ui/NumberField.solid.tsx'

export type StepperProps = {
  value: number | string | null
  step?: number
  min?: number
  max?: number
  onChange: (value: number) => void
  decimal?: boolean
  class?: string
  /** Classes for the labelled wrapper, the label and the number field (StyleX from a container). */
  wrapClass?: string
  labelClass?: string
  numClass?: string
  label?: SolidElement
  unit?: SolidElement
  invalid?: boolean
  disabled?: boolean
  onStep?: (value: number, step: number, direction: number) => number
  ariaLabel?: string
  /** A word instead of the number at a special value ("Bar" for an empty bar); ± still step from `value`. */
  display?: SolidElement
  of?: string
}

export default function Stepper(props: StepperProps) {
  const p = merge({ step: 1, min: 0, max: Infinity, decimal: true }, props)
  const clamp = (v: number) => Math.min(p.max, Math.max(p.min, v))
  const set = (v: number) => props.onChange(clamp(Math.round((v || 0) * 100) / 100))
  // From the number on screen (cleanNum), not a stored 44.996 behind it. Read when it runs, so a
  // held button keeps stepping from the latest value.
  const bump = (dir: number) => {
    const v = cleanNum(Number(props.value) || 0, p.step)
    set(props.onStep ? props.onStep(v, p.step, dir) : v + dir * p.step)
  }

  // Holding a button repeats the step, a little faster after a while.
  const hold = { delay: 0, tick: 0, count: 0, repeated: false }
  const stopHold = () => {
    clearTimeout(hold.delay)
    clearInterval(hold.tick)
    hold.delay = hold.tick = 0
  }
  const startHold = (dir: number) => {
    stopHold()
    hold.repeated = false
    hold.count = 0
    hold.delay = window.setTimeout(() => {
      const run = () => {
        hold.repeated = true
        hold.count++
        bump(dir)
        if (hold.count === 15) {
          clearInterval(hold.tick)
          hold.tick = window.setInterval(run, 40)
        }
      }
      hold.tick = window.setInterval(run, 80)
    }, 400)
  }
  onCleanup(stopHold)
  // The click that follows pointerup must not add a step once the hold repeated.
  const click = (dir: number) => {
    if (hold.repeated) hold.repeated = false
    else bump(dir)
  }

  // Without an ariaLabel the − and + take the stepper's own label ("Sets: Decrease"), so a sheet
  // with three steppers has no three buttons all called "Decrease" (P4). `of` is the row it sits in
  // when a list repeats it: "Set 2: Rest (s): Decrease".
  const own = () => nameIn(props.of, typeof props.label === 'string' ? props.label : '')
  const button = (dir: -1 | 1) => {
    const word = dir < 0 ? 'Decrease' : 'Increase'
    return (
      <button
        onPointerDown={(e) => {
          if (e.button === 0 || e.button == null) startHold(dir)
        }}
        onPointerUp={stopHold}
        onPointerCancel={stopHold}
        onPointerLeave={stopHold}
        onBlur={stopHold}
        onClick={() => click(dir)}
        aria-label={props.ariaLabel ? `${word} ${props.ariaLabel}` : nameIn(own(), word)}
        disabled={props.disabled}
      >
        <Icon name={dir < 0 ? 'minus' : 'plus'} />
      </button>
    )
  }
  const inner = () => (
    <div class={'stp ' + (props.class ?? '')}>
      {button(-1)}
      <span
        class="val"
        onFocusOut={() => {
          const v = Number(props.value) || 0
          if (clamp(v) !== v) props.onChange(clamp(v))
        }}
      >
        <Show when={props.display == null} fallback={<span class="stp-word">{props.display}</span>}>
          <NumberField
            value={props.value}
            decimal={p.decimal}
            step={p.step}
            class={props.numClass}
            onChange={props.onChange}
            disabled={props.disabled}
            aria-invalid={props.invalid ? 'true' : undefined}
            aria-label={props.ariaLabel || own() || undefined}
          />
          <Show when={props.unit}>{(unit) => <i>{unit()}</i>}</Show>
        </Show>
      </span>
      {button(1)}
    </div>
  )
  return (
    <Show when={props.label} fallback={inner()}>
      {(label) => (
        <div class={'stp-w ' + (props.wrapClass ?? '')}>
          <span class={'stp-l ' + (props.labelClass ?? '')}>{label()}</span>
          {inner()}
        </div>
      )}
    </Show>
  )
}
