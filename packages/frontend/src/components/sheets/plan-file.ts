// Plan files: export the whole plan or one programme, and read a picked file into the import sheet
// (lib/plan-share.ts, file format unchanged). A plain module (migration-plan.md, B8; was part of
// PlanFile.tsx): the import sheet is Solid (PlanImport.solid.tsx, lazy chunk), and so is the print step
// (PrintPlanSheet.solid.tsx).
import { useStore, type ProfileState } from '../../store/useStore.ts'
import { todayISO } from '../../lib/format.ts'
import { buildPlanBundle, buildProgrammeBundle, parsePlan } from '../../lib/plan-share.ts'
import { planImportSheet } from './solid-sheets-lazy.ts'
import { S, toast } from './shared/store.ts'

/* ============================ share / import a plan ============================ */
// What the Plan menu does with a plan: export it, import a friend's.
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
