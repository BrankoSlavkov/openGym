/** @jsxImportSource @solidjs/web */
/* ============================ weight picker (shared: body weight + goal) ============================ */
// The read-out is a field you type into, with ±0.1 beside it, ±0.5 and ±1 chips under it, and the
// slider over the fixed range (shared/body-weight.ts). migration-plan.md, B2; was in BwSheet.tsx.
import type { WeightUnit } from '../../lib/domain-types.ts'
import { fmtNum } from '../../lib/format.ts'
import { componentStyles, styles } from '../../sheets.styles.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../Icon.solid.tsx'
import NumberField from '../ui/NumberField.solid.tsx'
import Slider from '../ui/Slider.solid.tsx'
import { clampWeight, W_LO, wHi } from './shared/body-weight.ts'

export interface WeightInputProps {
  value: number
  setValue: (v: number) => void
  unit: WeightUnit
}

export default function WeightInput(props: WeightInputProps) {
  const onSlide = (v: number) => props.setValue(clampWeight(v, props.unit))
  const step = (by: number) => () => onSlide(props.value + by)
  return (
    <>
      <div {...sx('bwstep', styles.bwstep)}>
        <button {...sx('bw-pm', styles.bwPm)} onClick={step(-0.1)} aria-label={`Decrease by ${fmtNum(0.1)}`}>
          <Icon name="minus" />
        </button>
        <label {...sx('bw-read', componentStyles.bwRead)}>
          <NumberField
            fit
            value={props.value}
            onChange={(v) => props.setValue(v)}
            aria-label={`Weight (${props.unit})`}
            enterkeyhint="done"
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
          <span class="u"> {props.unit}</span>
        </label>
        <button {...sx('bw-pm', styles.bwPm)} onClick={step(0.1)} aria-label={`Increase by ${fmtNum(0.1)}`}>
          <Icon name="plus" />
        </button>
      </div>
      <div class="chips fit" style={{ 'justify-content': 'center', margin: '8px 0' }}>
        <button class="chip" onClick={step(-1)}>
          −1
        </button>
        <button class="chip" onClick={step(-0.5)}>
          −{fmtNum(0.5)}
        </button>
        <button class="chip" onClick={step(0.5)}>
          +{fmtNum(0.5)}
        </button>
        <button class="chip" onClick={step(1)}>
          +1
        </button>
      </div>
      <Slider
        value={Math.max(W_LO, Math.min(wHi(props.unit), props.value))}
        min={W_LO}
        max={wHi(props.unit)}
        step={0.5}
        onChange={onSlide}
        ariaLabel={`Weight (${props.unit})`}
      />
    </>
  )
}
