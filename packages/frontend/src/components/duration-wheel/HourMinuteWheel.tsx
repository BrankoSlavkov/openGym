/** @jsxImportSource @solidjs/web */
// The duration wheels for a longer span, in hours and minutes, in Solid (migration-plan.md, C6; was
// HourMinuteWheel in DurationWheel.tsx): `value` and `onChange` are minutes, the minutes wheel steps
// by `step`. The Coach's session length uses it, so it looks like every other time picker in the app.
// The scrolling is duration-wheel-core.ts, the columns WheelColumn.solid.tsx.
import { createMemo, createSignal } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { styles } from '../DurationWheel.styles.ts'
import { durationText } from '../../lib/duration.ts'
import { pad2 } from '../duration-wheel-core.ts'
import WheelColumn from './WheelColumn.solid.tsx'

export interface HourMinuteWheelProps {
  value?: number | string | null
  onChange: (minutes: number) => void
  min?: number
  max?: number
  step?: number
  class?: string
}

export default function HourMinuteWheel(props: HourMinuteWheelProps) {
  const min = () => props.min ?? 10
  const max = () => props.max ?? 235
  const step = () => props.step ?? 5
  const clamp = (n: HourMinuteWheelProps['value']) =>
    Math.max(min(), Math.min(max(), Math.round((Number(n) || 0) / step()) * step()))
  const v = createMemo(() => clamp(props.value))
  const h = createMemo(() => Math.floor(v() / 60))
  const mi = createMemo(() => (v() % 60) / step())
  const [nonce, setNonce] = createSignal(0)
  const pick = (hh: number, mm: number) => {
    const next = clamp(hh * 60 + mm * step())
    setNonce((n) => n + 1) // the wheels go back to what was kept, if it was clamped
    if (next !== v()) props.onChange(next)
  }
  const text = () => durationText(v() * 60)
  return (
    <div class={sx(['dw'], styles.wheel).class + ' ' + (props.class ?? '')} data-nodrag="" dir="ltr">
      <span {...sx('dw-band', styles.dwBand)} aria-hidden="true" />
      <WheelColumn
        count={Math.floor(max() / 60) + 1}
        index={h()}
        nonce={nonce()}
        step={1}
        onPick={(i) => pick(i, mi())}
        label="Hours"
        unit="h"
        valueText={text()}
        disabledAt={(i) => i * 60 > max() || i * 60 + 59 < min()}
      />
      <WheelColumn
        count={60 / step()}
        index={mi()}
        nonce={nonce()}
        step={3}
        format={(i) => pad2(i * step())}
        onPick={(i) => pick(h(), i)}
        label="Minutes"
        unit="min"
        valueText={text()}
        disabledAt={(i) => h() * 60 + i * step() > max() || h() * 60 + i * step() < min()}
      />
    </div>
  )
}
