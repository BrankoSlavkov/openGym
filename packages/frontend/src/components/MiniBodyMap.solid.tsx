/** @jsxImportSource @solidjs/web */
// A thumbnail of what one or more routines hit, for list rows, in Solid (migration-plan.md, D5a).
// Decoration beside the name: the row itself is the button, so the map is hidden from screen readers
// and takes no taps. Nothing at all for a routine that hits nothing yet.
import { createMemo, Show } from 'solid-js'
import type { RoutineSlot } from '../lib/domain-types.ts'
import BodyMap from './BodyMap.solid.tsx'
import { routinesLoad } from './body-map-core.ts'

export default function MiniBodyMap(props: {
  routines: readonly ({ ex?: RoutineSlot[] } | null | undefined)[]
  body?: string
  tour?: string
}) {
  const load = createMemo(() => routinesLoad(props.routines))
  return (
    <Show when={load()}>
      {(l) => (
        <span class="bm-mini-wrap" aria-hidden="true" data-tour={props.tour}>
          <BodyMap class="bm-mini" load={l()} body={props.body} />
        </span>
      )}
    </Show>
  )
}
