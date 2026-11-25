import { useState } from 'react'
import { useStore, type ProfileState } from '../../store/useStore.ts'
import { todayISO, exCount, routineCount } from '../../lib/format.ts'
import { nav } from '../../lib/nav.ts'
import { Button, Switch } from '../ui.tsx'
import { buildPlanBundle, buildProgrammeBundle, parsePlan, mergePlan } from '../../lib/plan-share.ts'
import PrintPlanSheet from '../PrintPlanSheet.tsx'
import { S, toast, ui, update } from './shared/store.ts'

/* ============================ share / print / import a plan ============================ */
// What the Plan menu does with a plan: export it, print it, import a friend's.
export const planHasRoutines = (st: Pick<ProfileState, 'routines'>) =>
  (st.routines || []).some((r) => r.ex && r.ex.length)
export async function exportPlanFile() {
  const st = S(),
    user = useStore.getState().user
  const bundle = buildPlanBundle(st, user?.name ? `${user.name}’s plan` : '')
  const json = JSON.stringify(bundle, null, 2)
  const name = 'opengym-plan-' + todayISO() + '.json'

  const blob = new Blob([json], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
  toast('Plan file saved. Send it to a friend!')
}
// One programme as a plan file (lib/plan-share.ts buildProgrammeBundle): its routines, its
// weekdays and its weeks, the same kind of file the import below reads.
export async function exportProgrammeFile(id: string) {
  const bundle = buildProgrammeBundle(S(), id)
  if (!bundle) return
  const json = JSON.stringify(bundle, null, 2)
  const name = 'opengym-programme-' + todayISO() + '.json'

  const blob = new Blob([json], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
  toast('Programme file saved. Send it to a friend!')
}
// The print step (components/PrintPlanSheet.tsx): "With pictures", then the browser's print
// dialog (→ Save as PDF). Without `routineId`
// it is the whole week; with it, that one routine (#282), and `name` names its print job.
export const printPlanSheet = ({ routineId, name }: { routineId?: string; name?: string } = {}) =>
  ui().openSheet((close) => <PrintPlanSheet routineId={routineId} name={name} close={close} />)
export const printWholePlan = () => printPlanSheet()
// A picked plan file → the import sheet, or a toast saying why not.
export function importPlanFile(f: Blob | null | undefined, onRead?: () => void) {
  if (!f) return
  const rd = new FileReader()
  rd.onload = () => {
    try {
      const bundle = parsePlan(rd.result, S().unit || 'kg')
      onRead?.()
      planImportSheet(bundle)
    }
    // parsePlan's own refusal is written for people; anything else is not shown raw.
    catch (e) {
      const notPlan = e instanceof Error && 'code' in e && e.code === 'not-plan'
      toast(notPlan ? `Import failed: ${e.message}` : 'Couldn’t read that file.')
    }
  }
  rd.readAsText(f)
}

/** A plan file read by parsePlan. */
export type PlanBundle = ReturnType<typeof parsePlan>
export const planImportSheet = (bundle: PlanBundle) =>
  ui().openSheet((close) => <PlanImport bundle={bundle} close={close} />)

function PlanImport({ bundle, close }: { bundle: PlanBundle; close: () => void }) {
  const [schedule, setSchedule] = useState(false)
  const apply = () => {
    update((s) => mergePlan(s, bundle, { schedule }))
    close()
    toast(
      bundle.routineCount === 1
        ? `Added ${bundle.routineCount} routine to your plan`
        : `Added ${bundle.routineCount} routines to your plan`,
    )
    nav('/plan')
  }
  return (
    <>
      <h3>{bundle.name ? `Import “${bundle.name}”` : 'Import this plan'}</h3>
      <div className="muted small" style={{ marginBottom: 14 }}>
        {routineCount(bundle.routineCount)}
        {' · ' + exCount(bundle.exerciseCount)}
        {bundle.scheduledDays > 0
          ? ' · ' +
            (bundle.scheduledDays === 1
              ? `scheduled on ${bundle.scheduledDays} day`
              : `scheduled on ${bundle.scheduledDays} days`)
          : ''}
        {bundle.programmes?.length > 0
          ? ' · ' +
            (bundle.programmes.length === 1
              ? `${bundle.programmes.length} programme`
              : `${bundle.programmes.length} programmes`)
          : ''}
      </div>
      <div className="dim small" style={{ marginBottom: 14, lineHeight: 1.4 }}>
        These are added as new routines. Nothing you already have is touched.
      </div>
      {bundle.dropped > 0 && (
        <div className="small" style={{ color: 'var(--gold-ink)', marginBottom: 14, lineHeight: 1.4 }}>
          {bundle.dropped === 1
            ? `${bundle.dropped} exercise in the file isn’t in your library and was left out.`
            : `${bundle.dropped} exercises in the file aren’t in your library and were left out.`}
        </div>
      )}
      {bundle.scheduledDays > 0 && (
        <div
          className="row between"
          style={{
            padding: '10px 2px',
            borderTop: '1px solid var(--sep)',
            borderBottom: '1px solid var(--sep)',
            marginBottom: 16,
            gap: 12,
          }}
        >
          <div>
            <div className="tt" style={{ fontSize: 'var(--fs-subhead)' }}>
              Use this weekly schedule
            </div>
            <div className="small dim">Replaces your current Mon–Sun assignments.</div>
          </div>
          <Switch checked={schedule} onChange={setSchedule} />
        </div>
      )}
      <Button variant="primary" onClick={apply}>
        Add to my plan
      </Button>
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={close}>
        Cancel
      </Button>
    </>
  )
}
