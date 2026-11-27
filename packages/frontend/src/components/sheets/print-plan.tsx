// The print step (components/PrintPlanSheet.tsx): "With pictures", then the browser's print
// dialog (→ Save as PDF). Without `routineId` it is the whole week; with it, that one routine (#282),
// and `name` names its print job. Still React with PrintPlanSheet (C7b); moved out of PlanFile.tsx,
// whose plan files and import sheet are plain and Solid now (migration-plan.md, B8).
import PrintPlanSheet from '../PrintPlanSheet.tsx'
import { ui } from './shared/store.ts'

export const printPlanSheet = ({ routineId, name }: { routineId?: string; name?: string } = {}) =>
  ui().openSheet((close) => <PrintPlanSheet routineId={routineId} name={name} close={close} />)
export const printWholePlan = () => printPlanSheet()
