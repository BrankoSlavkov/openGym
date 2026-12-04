/** @jsxImportSource @solidjs/web */
import { createMemo, Show } from 'solid-js'
import type { ProjectedWeighIn } from '../trainer-types.ts'

// The weight line of the last entries, scaled to its own range.
export function Spark(props: { points: ProjectedWeighIn[] }) {
  const ws = createMemo(() => props.points.map((p) => p.w)),
    lo = createMemo(() => Math.min(...ws())),
    hi = createMemo(() => Math.max(...ws())),
    span = createMemo(() => hi() - lo() || 1)
  const d = createMemo(() =>
    props.points
      .map(
        (p, i) =>
          `${((i / (props.points.length - 1)) * 100).toFixed(2)},${(36 - ((p.w - lo()) / span()) * 32 - 2).toFixed(2)}`,
      )
      .join(' '),
  )
  return (
    <Show when={props.points.length >= 2}>
      <svg class="tr-spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={d()} vector-effect="non-scaling-stroke" />
      </svg>
    </Show>
  )
}
