import { exOr } from '../../lib/exercises.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { Button } from '../ui.tsx'
import { canHaveStack } from '../../lib/dumbbells.ts'
import type { SlotCfg } from '../../lib/history.ts'
import { BarWeightEditor } from './config/BarWeightEditor.tsx'
import { StackEditor } from './config/StackEditor.tsx'
import { ui } from './shared/store.ts'

// Mid-workout sheet behind the ⋯ menu's "Plate loading" — same values, same editor.
interface BarWeightSheetProps {
  exId: string
  cfg?: SlotCfg | null
  close: () => void
}
function BarWeightSheet({ exId, cfg, close }: BarWeightSheetProps) {
  const ex = exOr(exId)
  return (
    <>
      <h3>Plate loading</h3>
      <div className={`muted small ${exerciseNameClass(ex)}`} style={{ marginBottom: 12 }}>
        {exerciseNameFor(ex)}
      </div>
      <BarWeightEditor ex={ex} cfg={cfg} extra="Applies to this exercise everywhere, not just this plan." />
      {canHaveStack(ex) && (
        <>
          <h4 className="sec">Weight stack</h4>
          <StackEditor ex={ex} />
        </>
      )}
      <Button variant="primary" onClick={close}>
        Done
      </Button>
    </>
  )
}
export const barWeightSheet = (exId: string, cfg?: SlotCfg | null) =>
  ui().openSheet((close) => <BarWeightSheet exId={exId} cfg={cfg} close={close} />)
