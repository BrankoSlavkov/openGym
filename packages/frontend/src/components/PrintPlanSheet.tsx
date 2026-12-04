/** @jsxImportSource @solidjs/web */
// The step before the plan goes to paper (#817), in Solid (migration-plan.md, C7b; was
// PrintPlanSheet.tsx and sheets/print-plan.tsx): what is printed, and whether each exercise gets its
// picture. Opened from the Plan menu (the whole week) and from a routine's editor (that one routine,
// #282, `name` naming its print job); both print through lib/plan-share.ts printPlan, the browser's
// print dialog (→ Save as PDF).
//
// "With pictures" is on unless this device turned it off: the pictures are the 180 px stills the
// app already has (served next to the web app and kept by its service worker), so they are there
// offline, and they are small enough on paper (27 mm) that a page is mostly white. Loading them
// takes a moment; the button says so, and after a few seconds the plan prints with whatever loaded
// (lib/print-pictures.ts).
import { createSignal, onCleanup } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { printPlan } from '../lib/plan-share.ts'
import { readPrintPictures, writePrintPictures } from '../lib/print-pictures.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { Button, Row, Switch } from './ui.solid.ts'

function PrintPlanSheet(props: { routineId?: string; name?: string; close: () => void }) {
  const [pictures, setPictures] = createSignal(readPrintPictures())
  const [busy, setBusy] = createSignal(false)
  // Swiped away while the pictures load: nothing prints.
  let gone = false
  onCleanup(() => {
    gone = true
  })
  const toggle = (on: boolean) => {
    setPictures(on)
    writePrintPictures(on)
  }
  const go = async () => {
    if (busy()) return
    setBusy(true)
    const S = useStore.getState().S
    const owner = useStore.getState().user?.name || ''
    let closed = false
    const shut = () => {
      if (gone) return false
      if (!closed) {
        closed = true
        props.close()
      }
      return true
    }
    try {
      // The sheet stays up while the pictures load, so the button can say what is happening;
      // it closes before the print dialog opens over it.
      await printPlan(S, owner, {
        ...(props.routineId ? { routineId: props.routineId } : {}),
        name: props.name,
        withPictures: pictures(),
        beforePrint: shut,
      })
    } finally {
      shut()
    }
  }
  return (
    <>
      <h3 style={{ 'margin-bottom': '10px' }}>{props.name || 'Weekly Training Plan'}</h3>
      <div class="list menu-list" style={{ 'margin-bottom': '12px' }}>
        <Row
          icon="image"
          title="With pictures"
          subtitle="A small picture next to each exercise, like a plan from the gym."
        >
          <Switch checked={pictures()} onChange={toggle} aria-label="With pictures" />
        </Row>
      </div>
      <Button variant="primary" disabled={busy()} onClick={() => void go()}>
        {busy() ? 'Loading…' : 'Print / Save as PDF'}
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}

export const printPlanSheet = ({ routineId, name }: { routineId?: string; name?: string } = {}) =>
  openSolidSheet((close) => <PrintPlanSheet routineId={routineId} name={name} close={close} />)
export const printWholePlan = () => printPlanSheet()
