/** @jsxImportSource @solidjs/web */
// An iOS-style duration picker in Solid (migration-plan.md, A4; the React file keeps the hours and
// minutes wheel for the Coach intake): two scroll wheels, minutes and seconds, any value in
// [min, max]. A value outside the range (15:30 on a 15:00 wheel, 0:03 on a 5-second minimum) is
// reported clamped and the wheel rolls back to it, the way the iOS timer does. The scrolling itself
// is duration-wheel-core.ts.
//
// Keyboard and screen readers get one spinbutton per wheel: arrows step by one, Page Up/Down by
// a bigger step, Home/End jump to the ends. Both carry the whole duration as aria-valuetext
// ("1 minute 30 seconds"), so either wheel tells you what is set. The wheels are laid out left to
// right in every language (minutes first, the way a duration is written in digits).
//
//   <DurationWheel value={sec()} onChange={setSec} max={900} off="Off" />
//   durationSheet({ title, value, max, off, onDone: sec => … })   // the sheet with a Done button
import { createMemo, createSignal, Show, untrack, type Element as SolidElement } from 'solid-js'
import { sx } from '../solid/sx.ts'
import { styles } from './DurationWheel.styles.ts'
import { REST_MAX, clampDuration, splitDuration, joinDuration, fmtDuration, durationText } from '../lib/duration.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { pad2 } from './duration-wheel-core.ts'
import WheelColumn from './duration-wheel/WheelColumn.solid.tsx'

export interface DurationWheelProps {
  value?: number | string | null
  onChange: (value: number) => void
  min?: number
  max?: number
  /** Names 0 for a screen reader ("Off" for the rest timer); without it 0 reads as "0 seconds". */
  off?: string | null
  class?: string
  /**
   * Hands over a reader of the duration the wheels show right now, also while one is still rolling
   * to rest: a Done tapped straight after a flick must not save the value from before it.
   */
  reader?: (read: () => number) => void
}

/** Minutes and seconds wheels; `onChange(sec)` gets every value they come to rest on, clamped. */
export default function DurationWheel(props: DurationWheelProps) {
  const min = () => props.min ?? 0
  const max = () => props.max ?? REST_MAX
  const v = createMemo(() => clampDuration(props.value, min(), max()))
  const m = createMemo(() => splitDuration(v()).m)
  const s = createMemo(() => splitDuration(v()).s)
  const [nonce, setNonce] = createSignal(0)
  let mRow: (() => number) | undefined
  let sRow: (() => number) | undefined
  untrack(() => props.reader)?.(() => joinDuration(mRow ? mRow() : m(), sRow ? sRow() : s(), min(), max()))
  const pick = (mm: number, ss: number) => {
    const next = joinDuration(mm, ss, min(), max())
    setNonce((n) => n + 1) // the wheels go back to what was kept, if it was clamped
    if (next !== v()) props.onChange(next)
  }
  const text = () => durationText(v(), { off: props.off ?? null })
  return (
    <div class={sx(['dw'], styles.wheel).class + ' ' + (props.class ?? '')} data-nodrag="" dir="ltr">
      <span {...sx('dw-band', styles.dwBand)} aria-hidden="true" />
      <WheelColumn
        count={Math.floor(max() / 60) + 1}
        index={m()}
        nonce={nonce()}
        step={5}
        rowRef={(r) => (mRow = r)}
        onPick={(i) => pick(i, s())}
        label="Minutes"
        unit="min"
        valueText={text()}
        disabledAt={(i) => i * 60 > max() || (i + 1) * 60 - 1 < min()}
      />
      <WheelColumn
        count={60}
        index={s()}
        nonce={nonce()}
        step={10}
        format={pad2}
        rowRef={(r) => (sRow = r)}
        onPick={(i) => pick(m(), i)}
        label="Seconds"
        unit="sec"
        valueText={text()}
        disabledAt={(i) => m() * 60 + i > max() || m() * 60 + i < min()}
      />
    </div>
  )
}

export interface DurationSheetOptions {
  title: SolidElement
  value?: number | string | null
  min?: number
  max?: number
  off?: string | null
  footer?: SolidElement
  onDone: (seconds: number) => void
}

/* A sheet with the wheel, a read-out of what is set and Done. Nothing is saved until Done:
   closing the sheet any other way leaves the setting as it was. */
function DurationSheet(
  props: Required<Omit<DurationSheetOptions, 'value'>> & { value: DurationSheetOptions['value']; close: () => void },
) {
  const [v, setV] = createSignal(untrack(() => clampDuration(props.value, props.min, props.max)))
  let read: (() => number) | undefined
  return (
    <>
      <h3>{props.title}</h3>
      <div {...sx('dw-read', styles.readout)} aria-hidden="true">
        {fmtDuration(v(), { off: props.off })}
      </div>
      <DurationWheel
        value={v()}
        onChange={(x) => setV(x)}
        min={props.min}
        max={props.max}
        off={props.off}
        reader={(r) => (read = r)}
      />
      <Show when={props.footer}>
        <p {...sx(['dim', 'small'], styles.footer)}>{props.footer}</p>
      </Show>
      {/* Button.solid's markup without importing it: its Icon (and Lucide) would land in the first load,
          since the React sheets open this sheet. */}
      <button
        class="btn primary"
        onClick={() => {
          const now = read ? read() : v()
          props.close()
          props.onDone(now)
        }}
      >
        <span>Done</span>
      </button>
      <div style={{ height: '8px' }} />
    </>
  )
}

/** Opens the wheel in a bottom sheet; `onDone(sec)` runs on Done with the clamped value. */
export function durationSheet(opts: DurationSheetOptions) {
  const { title, value, min = 0, max = REST_MAX, off = null, footer = null, onDone } = opts
  return openSolidSheet((close) => (
    <DurationSheet
      title={title}
      value={value}
      min={min}
      max={max}
      off={off}
      footer={footer}
      onDone={onDone}
      close={close}
    />
  ))
}
