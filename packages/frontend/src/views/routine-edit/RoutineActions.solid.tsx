/** @jsxImportSource @solidjs/web */
import { nav } from '../../lib/nav.ts'
import { useStore } from '../../store/useStore.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { copyRoutine, deleteRoutine } from '../../lib/routines.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { shareRoutineSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { printPlanSheet } from './react-routine-parts.ts'

// The routine's own actions (P4): copy, share and print in one grouped list, and Delete on its own
// below it.
export default function RoutineActions(props: { r: Routine; id: string }) {
  // This routine on paper (#282): the print step (printPlanSheet, "With pictures" #817), then the
  // weekly printout's page for one session through the browser's print dialog (→ Save as PDF).
  // A routine that arrived from an import or another client may have no name; the job gets one.
  const printRoutine = () => printPlanSheet({ routineId: props.id, name: props.r.name || 'Routine' })
  const copy = () => {
    const c = copyRoutine(props.r, 'Copy')
    useStore.getState().update((s) => {
      s.routines.push(c)
    })
    nav('/plan/r/' + c.id)
  }
  const remove = () =>
    confirmSheet({
      title: 'Delete routine?',
      message: `“${props.r.name}” and its exercises will be removed.`,
      confirmText: 'Delete',
      danger: true,
      onConfirm: () => {
        useStore.getState().update((s) => {
          deleteRoutine(s, props.id)
        })
        nav('/plan')
      },
    })
  return (
    <>
      <div class="sect-b re-acts">
        <button type="button" class="lrow tap" onClick={copy}>
          <Icon name="copy" class="re-act-i" />
          <span class="lrow-m">
            <span class="lrow-t">Copy routine</span>
          </span>
        </button>
        {/* A link a friend taps to add this routine to their own openGym (components/routine-share/). */}
        <button type="button" class="lrow tap" disabled={!props.r.ex.length} onClick={() => shareRoutineSheet(props.r)}>
          <Icon name="share" class="re-act-i" />
          <span class="lrow-m">
            <span class="lrow-t">Share with a friend</span>
          </span>
        </button>
        <button type="button" class="lrow tap" disabled={!props.r.ex.length} onClick={printRoutine}>
          <Icon name="download" class="re-act-i" />
          <span class="lrow-m">
            <span class="lrow-t">Print / Save as PDF</span>
          </span>
        </button>
      </div>
      <div class="sect-b re-acts re-danger">
        <button type="button" class="lrow tap danger" onClick={remove}>
          <Icon name="trash" class="re-act-i" />
          <span class="lrow-m">
            <span class="lrow-t">Delete routine</span>
            <span class="lrow-s">{`“${props.r.name}” and its exercises will be removed.`}</span>
          </span>
        </button>
      </div>
    </>
  )
}
