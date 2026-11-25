// Whether the tour or a tutorial is open, and which question or flow: the Solid side of useTour
// (lib/tour.ts). The tour's own tiny store stays in lib/tour.ts, which the main bundle carries;
// this follows it as a signal.
import { createSignal, onSettled } from 'solid-js'
import { subscribeTour, tourState } from '../lib/tour.ts'

/** The tour's state as an accessor: null, an offer, a resume question or a run (lib/tour.ts). */
export function createTour() {
  const [state, setState] = createSignal(tourState(), { equals: false })
  onSettled(() => {
    // Anything that opened or closed between creation and now counts too.
    setState(tourState())
    return subscribeTour(() => setState(tourState()))
  })
  return state
}
