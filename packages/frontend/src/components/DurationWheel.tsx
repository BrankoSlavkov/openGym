// An iOS-style time picker: scroll wheels, any value in a range (the behaviour is in
// duration-wheel-core.ts, shared with the Solid wheel).
//
// The minutes-and-seconds wheel and its sheet are Solid now (DurationWheel.solid.tsx, migration-plan.md
// A4); `durationSheet` is re-exported here so the React callers keep their import. What stays React is
// the hours-and-minutes wheel the Coach intake draws inline (CoachIntake.tsx), until that screen moves.
//
// Keyboard and screen readers get one spinbutton per wheel: arrows step by one, Page Up/Down by
// a bigger step, Home/End jump to the ends. Both carry the whole duration as aria-valuetext.
// The wheels are laid out left to right in every language; the unit labels follow the page direction.
import * as stylex from '@stylexjs/stylex'
import { styles } from './DurationWheel.styles.ts'
import { useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import { durationText } from '../lib/duration.ts'
import { attachWheel, keyRow, pad2, type WheelController } from './duration-wheel-core.ts'

export { durationSheet } from './DurationWheel.solid.tsx'
export { WHEEL_ITEM, SETTLE_MS } from './duration-wheel-core.ts'

interface WheelColumnProps {
  count: number
  index: number
  onPick: (index: number) => void
  label: string
  unit: string
  format?: (index: number) => string
  valueText: string
  disabledAt?: (index: number) => boolean
  step?: number
  nonce?: number
}
type TimePickerProps = {
  value?: number | string | null
  onChange: (value: number) => void
  min?: number
  max?: number
  className?: string
}

/**
 * One wheel. `index` is what the parent holds; `onPick(i)` is called when the wheel comes to
 * rest on another row. `nonce` re-syncs the wheel to `index` after a pick the parent clamped.
 */
function WheelColumn({
  count,
  index,
  onPick,
  label,
  unit,
  format = String,
  valueText,
  disabledAt,
  step = 10,
  nonce = 0,
}: WheelColumnProps) {
  const scroller = useRef<HTMLDivElement>(null)
  const ctl = useRef<WheelController | null>(null)
  const [shown, setShown] = useState(index)
  const latest = useRef({ index, onPick, count })
  latest.current = { index, onPick, count }

  // Attached before the first sync below (layout effects run in order).
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const c = attachWheel(el, {
      count: () => latest.current.count,
      index: () => latest.current.index,
      onPick: (i) => latest.current.onPick(i),
      onShown: setShown,
    })
    ctl.current = c
    return () => {
      c.dispose()
      ctl.current = null
    }
  }, [])
  // Start where the value is; follow it when it changes from outside (a key, a clamp).
  useLayoutEffect(() => {
    ctl.current?.sync()
  }, [index, nonce])

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = keyRow(e.key, index, count, step)
    if (i === undefined) return
    e.preventDefault()
    if (i !== index) onPick(i)
  }

  return (
    <div
      className={'dw-col ' + stylex.props(styles.column).className}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={index}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuetext={valueText}
      onKeyDown={key}
    >
      <div className={'dw-scroll ' + stylex.props(styles.dwScroll).className} ref={scroller}>
        <div className={'dw-pad ' + stylex.props(styles.dwPad).className} aria-hidden="true" />
        {Array.from({ length: count }, (_, i) => {
          const selected = i === shown
          const unavailable = !!disabledAt?.(i)
          const item = stylex.props(styles.item, selected && styles.selected, unavailable && styles.unavailable)
          return (
            <div
              key={i}
              aria-hidden="true"
              className={'dw-it ' + (selected ? 'on ' : '') + (unavailable ? 'out ' : '') + item.className}
              onClick={() => ctl.current?.tap(i)}
            >
              <span className="dw-n">{format(i)}</span>
            </div>
          )
        })}
        <div className={'dw-pad ' + stylex.props(styles.dwPad).className} aria-hidden="true" />
      </div>
      {unit && (
        <span className={'dw-unit ' + stylex.props(styles.dwUnit).className} aria-hidden="true">
          {unit}
        </span>
      )}
    </div>
  )
}

/**
 * The same wheels for a longer span in hours and minutes: `value` and `onChange` are minutes,
 * the minutes wheel steps by `step`. The Coach's session length uses it, so it looks like every
 * other time picker in the app.
 */
export function HourMinuteWheel({
  value,
  onChange,
  min = 10,
  max = 235,
  step = 5,
  className = '',
}: TimePickerProps & { step?: number }) {
  const clamp = (n: TimePickerProps['value']) =>
    Math.max(min, Math.min(max, Math.round((Number(n) || 0) / step) * step))
  const v = clamp(value)
  const h = Math.floor(v / 60),
    mi = (v % 60) / step
  const [nonce, setNonce] = useState(0)
  const live = useRef({ h, mi })
  live.current = { h, mi }
  const pick = (hh: number, mm: number) => {
    const next = clamp(hh * 60 + mm * step)
    setNonce((n) => n + 1)
    if (next !== v) onChange(next)
  }
  const text = durationText(v * 60)
  return (
    <div className={'dw ' + stylex.props(styles.wheel).className + ' ' + className} data-nodrag="" dir="ltr">
      <span className={'dw-band ' + stylex.props(styles.dwBand).className} aria-hidden="true" />
      <WheelColumn
        count={Math.floor(max / 60) + 1}
        index={h}
        nonce={nonce}
        step={1}
        onPick={(i) => pick(i, live.current.mi)}
        label="Hours"
        unit="h"
        valueText={text}
        disabledAt={(i) => i * 60 > max || i * 60 + 59 < min}
      />
      <WheelColumn
        count={60 / step}
        index={mi}
        nonce={nonce}
        step={3}
        format={(i) => pad2(i * step)}
        onPick={(i) => pick(live.current.h, i)}
        label="Minutes"
        unit="min"
        valueText={text}
        disabledAt={(i) => h * 60 + i * step > max || h * 60 + i * step < min}
      />
    </div>
  )
}
