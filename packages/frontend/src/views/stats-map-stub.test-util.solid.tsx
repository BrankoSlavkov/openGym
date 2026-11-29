/** @jsxImportSource @solidjs/web */
// Stands in for BodyMap.solid.tsx in the Stats tests that check the figures a map is drawn from
// (the real one only shows them as a shade): written out as attributes, with two muscles to tap.
//
//   vi.mock('../components/BodyMap.solid.tsx', () => import('./stats-map-stub.test-util.solid.tsx'))
import { For } from 'solid-js'
import type { BodyMapOptions } from '../components/body-map-core.ts'

export default function BodyMap(props: BodyMapOptions & { class?: string }) {
  return (
    <div
      class={props.class}
      data-body-map="true"
      data-load={JSON.stringify(props.load ?? null)}
      data-thresholds={JSON.stringify(props.thresholds ?? null)}
      data-selected-muscle={String(props.selected ?? '')}
    >
      <For each={['chest', 'trapezius']}>
        {(m) => (
          <button data-map-muscle={m} onClick={() => props.onMuscle?.(m)}>
            {m}
          </button>
        )}
      </For>
    </div>
  )
}

export function BodyMapLegend() {
  return <div data-body-map-legend="true" />
}
