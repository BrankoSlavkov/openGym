/** @jsxImportSource @solidjs/web */
// The app tour and its tutorials: coach marks on the real screens (lib/tour.ts has the steps and
// the record). In Solid (migration-plan.md, A6; was Tour.tsx). Its own chunk, loaded by the shell
// only while the tour or its question is open (App.solid.tsx), so a normal start pays nothing for it.
//
// A way to another screen is shown on the real control (a tab, the gear, a back button) and waits
// for the tap, with "Show me" to do it for you. The workout stops run on a sample session, the
// plan tutorial builds its routine in a copy until Save, and the data tutorial edits a copy with a
// pretend workout in it (tour/tour-sandbox.ts): none of those copies is saved or synced.
import { createMemo, Show, untrack } from 'solid-js'
import type { Flow } from '../lib/tour.ts'
import { createTour } from '../primitives/create-tour.ts'
import TourQuestion from './tour/TourQuestion.solid.tsx'
import TourRun from './tour/TourRun.solid.tsx'

export { _setAnchorWait, findAnchor } from './tour/tour-frame.ts'
export { commitPlan, endPractice, leaveSandbox, startPractice } from './tour/tour-sandbox.ts'

export default function Tour() {
  const st = createTour()
  // One key per run (its flow) and per question: a new flow or a new question is a new component.
  const flow = createMemo((): Flow | null => {
    const s = st()
    return s?.kind === 'run' ? s.flow || 'tour' : null
  })
  const ask = createMemo(() => {
    const s = st()
    return s && s.kind !== 'run' ? s.kind : null
  })
  const at = () => {
    const s = untrack(st)
    return s && s.kind !== 'offer' ? s.at : null
  }
  return (
    <>
      <Show when={flow()} keyed>
        {(f) => <TourRun at={at()} flow={f} />}
      </Show>
      <Show when={ask()} keyed>
        {(k) => <TourQuestion kind={k} at={at()} />}
      </Show>
    </>
  )
}
