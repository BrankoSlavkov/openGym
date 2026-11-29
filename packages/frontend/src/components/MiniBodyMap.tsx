import type { RoutineSlot } from '../lib/domain-types.ts'
import { useMemo } from 'react'
import BodyMap from './BodyMap.tsx'
import { routinesLoad } from './body-map-core.ts'

// A thumbnail of what one or more routines hit, for list rows (Plan's routines, Home's Today).
// Decoration beside the name: the row itself is the button, so the map is hidden from screen
// readers and takes no taps. Nothing at all for a routine that hits nothing yet.
export default function MiniBodyMap({
  routines,
  body,
  tour,
}: {
  routines: readonly ({ ex?: RoutineSlot[] } | null | undefined)[]
  body?: string
  tour?: string
}) {
  const load = useMemo(() => routinesLoad(routines), [routines])
  if (!load) return null
  return (
    <span className="bm-mini-wrap" aria-hidden="true" data-tour={tour}>
      <BodyMap className="bm-mini" load={load} body={body} />
    </span>
  )
}
