/** @jsxImportSource @solidjs/web */
// One column of the scroll-wheel picker, in Solid (migration-plan.md, A4). The scrolling, settling,
// ticking and the drum look are duration-wheel-core.ts, shared with the React wheel; this is the
// markup and the spinbutton keys around it.
import { createEffect, createSignal, For, onSettled, Show, untrack } from 'solid-js'
// stylex.attrs directly for the scroller: sx()'s StyleXStyles type rejects its perspective value.
import * as stylex from '@stylexjs/stylex'
import { sx } from '../../solid/sx.ts'
import { styles } from '../DurationWheel.styles.ts'
import { attachWheel, keyRow, type WheelController } from '../duration-wheel-core.ts'

export interface WheelColumnProps {
  count: number
  index: number
  onPick: (index: number) => void
  label: string
  unit: string
  format?: (index: number) => string
  valueText: string
  disabledAt?: (index: number) => boolean
  step?: number
  /** Changes after a pick the parent clamped: the wheel rolls back to `index`. */
  nonce?: number
  /** Hands over a reader of the row under the band right now, settled or not. */
  rowRef?: (live: () => number) => void
}

/**
 * One wheel. `index` is what the parent holds; `onPick(i)` is called when the wheel comes to
 * rest on another row.
 */
export default function WheelColumn(props: WheelColumnProps) {
  let scroller: HTMLDivElement | undefined
  let ctl: WheelController | undefined
  const [shown, setShown] = createSignal(untrack(() => props.index))
  const rows = () => Array.from({ length: props.count }, (_, i) => i)
  untrack(() => props.rowRef)?.(() => (ctl ? ctl.live() : props.index))

  onSettled(() => {
    if (!scroller) return
    const c = attachWheel(scroller, {
      count: () => props.count,
      index: () => props.index,
      onPick: (i) => props.onPick(i),
      onShown: setShown,
    })
    ctl = c
    c.sync()
    return () => {
      c.dispose()
      ctl = undefined
    }
  })
  // Follow the value when it changes from outside (a key, a clamp).
  createEffect(
    () => props.index + ':' + (props.nonce ?? 0),
    () => ctl?.sync(),
  )

  const key = (e: KeyboardEvent) => {
    const i = keyRow(e.key, props.index, props.count, props.step ?? 10)
    if (i === undefined) return
    e.preventDefault()
    if (i !== props.index) props.onPick(i)
  }
  const itemClass = (i: number) => {
    const selected = i === shown()
    const unavailable = !!props.disabledAt?.(i)
    return sx(
      ['dw-it', selected && 'on', unavailable && 'out'],
      styles.item,
      selected && styles.selected,
      unavailable && styles.unavailable,
    ).class
  }

  return (
    <div
      {...sx('dw-col', styles.column)}
      role="spinbutton"
      tabindex={0}
      aria-label={props.label}
      aria-valuenow={props.index}
      aria-valuemin={0}
      aria-valuemax={props.count - 1}
      aria-valuetext={props.valueText}
      onKeyDown={key}
    >
      <div class={'dw-scroll ' + (stylex.attrs(styles.dwScroll).class ?? '')} ref={(el) => (scroller = el)}>
        <div {...sx('dw-pad', styles.dwPad)} aria-hidden="true" />
        <For each={rows()}>
          {(i) => (
            <div aria-hidden="true" class={itemClass(i)} onClick={() => ctl?.tap(i)}>
              <span class="dw-n">{(props.format ?? String)(i)}</span>
            </div>
          )}
        </For>
        <div {...sx('dw-pad', styles.dwPad)} aria-hidden="true" />
      </div>
      <Show when={props.unit}>
        <span {...sx('dw-unit', styles.dwUnit)} aria-hidden="true">
          {props.unit}
        </span>
      </Show>
    </div>
  )
}
