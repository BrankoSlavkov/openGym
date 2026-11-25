/** @jsxImportSource @solidjs/web */
// The slider (Solid; the React one is in ui.tsx). Pointer-driven so the fill, track and thumb are
// all ours: no ::-webkit-* pseudo-elements, so it looks the same everywhere and takes the accent.
// The arithmetic (RTL, the grab distance, steps) is shared in ui-core.ts.
import { createEffect, createMemo, createSignal } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { styles } from '../ui.styles.ts'
import { sliderGrab, sliderKey, sliderPct, sliderValueAt } from '../ui-core.ts'

export default function Slider(props: {
  value: number
  min?: number
  max?: number
  step?: number
  onChange: (value: number) => void
  onEnd?: () => void
  class?: string
  disabled?: boolean
  ariaLabel?: string
  ariaValueText?: string
}) {
  let el: HTMLDivElement | undefined
  const [drag, setDrag] = createSignal(false)
  // Grabbing the knob drags it relative to where the finger landed.
  let offset = 0
  const range = () => ({ min: props.min ?? 0, max: props.max ?? 100, step: props.step ?? 1 })
  const pct = createMemo(() => sliderPct(props.value, props.min ?? 0, props.max ?? 100))
  const at = (clientX: number) => (el ? sliderValueAt(clientX, el.getBoundingClientRect(), range()) : props.value)

  createEffect(drag, (on) => {
    if (!on) return
    const move = (e: PointerEvent) => {
      e.preventDefault()
      props.onChange(at(e.clientX - offset))
    }
    const up = () => {
      setDrag(false)
      props.onEnd?.()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  })

  return (
    <div
      ref={(n) => (el = n)}
      class={['sld', { dragging: drag() }, props.class]}
      role="slider"
      tabindex={props.disabled ? -1 : 0}
      aria-valuenow={props.value}
      aria-valuemin={props.min ?? 0}
      aria-valuemax={props.max ?? 100}
      aria-label={props.ariaLabel}
      aria-valuetext={props.ariaValueText}
      aria-disabled={props.disabled ? 'true' : 'false'}
      data-nodrag /* keeps the sheet from swipe-dismissing */
      onKeyDown={(e) => {
        if (props.disabled) return
        const next = sliderKey(e.key, props.value, range())
        if (next === null) return
        e.preventDefault()
        props.onChange(next)
        props.onEnd?.()
      }}
      onPointerDown={(e) => {
        if (props.disabled) return
        e.currentTarget.setPointerCapture?.(e.pointerId)
        offset = sliderGrab(e.clientX, e.currentTarget.getBoundingClientRect(), pct())
        setDrag(true)
        if (!offset) props.onChange(at(e.clientX))
      }}
    >
      <span {...sx('sld-track', styles.sldTrack)}>
        <span {...sx('sld-fill', styles.sldFill)} style={{ width: pct() + '%' }} />
      </span>
      <span class="sld-knob" style={{ 'inset-inline-start': pct() + '%' }} />
    </div>
  )
}
