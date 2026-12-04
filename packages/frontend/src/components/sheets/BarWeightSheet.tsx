// Mid-workout sheet behind the ⋯ menu's "Plate loading": same values, same editor (migration-plan.md,
// B1; was BarWeightSheet.tsx). The editors are Solid since B3 (config/*.tsx).
import { Show } from 'solid-js'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { canHaveStack } from '../../lib/dumbbells.ts'
import type { SlotCfg } from '../../lib/history.ts'
import { openSheet } from '../../shell/open-sheet.ts'
import Button from '../Button.tsx'
import BarWeightEditor from './config/BarWeightEditor.tsx'
import StackEditor from './config/StackEditor.tsx'

function BarWeightSheet(props: { exId: string; cfg?: SlotCfg | null; close: () => void }) {
  const ex = exOr(props.exId)
  return (
    <>
      <h3>Plate loading</h3>
      <div class={`muted small ${exerciseNameClass(ex)}`} style={{ 'margin-bottom': '12px' }}>
        {exerciseNameFor(ex)}
      </div>
      <BarWeightEditor ex={ex} cfg={props.cfg} extra="Applies to this exercise everywhere, not just this plan." />
      <Show when={canHaveStack(ex)}>
        <h4 class="sec">Weight stack</h4>
        <StackEditor ex={ex} />
      </Show>
      <Button variant="primary" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}

export const barWeightSheet = (exId: string, cfg?: SlotCfg | null) =>
  openSheet((close) => <BarWeightSheet exId={exId} cfg={cfg} close={close} />)
