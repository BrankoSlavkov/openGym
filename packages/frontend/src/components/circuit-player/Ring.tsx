/** @jsxImportSource @solidjs/web */
// The ring: a full circle is the step, the arc what is left of it. Updated with the clock.
import { Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { componentStyles, styles } from '../CircuitPlayer.styles.ts'

const R = 46
const C = 2 * Math.PI * R

export default function Ring(props: { frac: number | null; phase: string }) {
  return (
    <svg {...sx('cp-ring', componentStyles.cpRing)} viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r={R} {...sx('cp-ring-bg', styles.cpRingBg)} />
      <Show when={props.frac != null}>
        <circle
          cx="50"
          cy="50"
          r={R}
          class={'cp-ring-fg ' + props.phase}
          stroke-dasharray={String(C)}
          stroke-dashoffset={String(C * (1 - Math.max(0, Math.min(1, props.frac ?? 0))))}
        />
      </Show>
    </svg>
  )
}
