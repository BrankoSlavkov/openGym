import { useNavigate } from '../../router/hooks.tsx'
import { useStore } from '../../store/useStore.ts'
import { confirmSheet, printPlanSheet } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { shareRoutineSheet } from '../../components/RoutineShare.tsx'
import { copyRoutine, deleteRoutine } from '../../lib/routines.ts'
import type { Routine } from '../../lib/domain-types.ts'

// The routine's own actions (P4): copy, share and print in one grouped list, and Delete on its own
// below it.
export default function RoutineActions({ r, id }: { r: Routine; id: string }) {
  const nav = useNavigate()
  const update = useStore((s) => s.update)
  // This routine on paper (#282): the print step (sheets.tsx printPlanSheet, "With pictures"
  // #817), then the weekly printout's page for one session through the same two print paths: the
  // browser's print dialog (→ Save as PDF) on the web, the native Print plugin in the app.
  // Android's print manager refuses a job without a name. The editor never leaves a name blank,
  // but a routine that arrived from an import or another client may have none.
  const printRoutine = () => printPlanSheet({ routineId: id, name: r.name || 'Routine' })
  return (
    <>
      <div className="sect-b re-acts">
        <button
          type="button"
          className="lrow tap"
          onClick={() => {
            const copy = copyRoutine(r, 'Copy')
            update((s) => {
              s.routines.push(copy)
            })
            nav('/plan/r/' + copy.id)
          }}
        >
          <Icon name="copy" className="re-act-i" />
          <span className="lrow-m">
            <span className="lrow-t">Copy routine</span>
          </span>
        </button>
        {/* A link a friend taps to add this routine to their own openGym (components/RoutineShare.jsx). */}
        <button type="button" className="lrow tap" disabled={!r.ex.length} onClick={() => shareRoutineSheet(r)}>
          <Icon name="share" className="re-act-i" />
          <span className="lrow-m">
            <span className="lrow-t">Share with a friend</span>
          </span>
        </button>
        <button type="button" className="lrow tap" disabled={!r.ex.length} onClick={printRoutine}>
          <Icon name="download" className="re-act-i" />
          <span className="lrow-m">
            <span className="lrow-t">Print / Save as PDF</span>
          </span>
        </button>
      </div>
      <div className="sect-b re-acts re-danger">
        <button
          type="button"
          className="lrow tap danger"
          onClick={() =>
            confirmSheet({
              title: 'Delete routine?',
              message: `“${r.name}” and its exercises will be removed.`,
              confirmText: 'Delete',
              danger: true,
              onConfirm: () => {
                update((s) => {
                  deleteRoutine(s, id)
                })
                nav('/plan')
              },
            })
          }
        >
          <Icon name="trash" className="re-act-i" />
          <span className="lrow-m">
            <span className="lrow-t">Delete routine</span>
            <span className="lrow-s">{`“${r.name}” and its exercises will be removed.`}</span>
          </span>
        </button>
      </div>
    </>
  )
}
