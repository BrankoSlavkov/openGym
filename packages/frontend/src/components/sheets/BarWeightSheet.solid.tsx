/** @jsxImportSource @solidjs/web */
// Mid-workout sheet behind the ⋯ menu's "Plate loading": same values, same editor (migration-plan.md,
// B1; was BarWeightSheet.tsx). The editors are still React (B3), drawn through islands.
import { Show } from 'solid-js'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { canHaveStack } from '../../lib/dumbbells.ts'
import type { SlotCfg } from '../../lib/history.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import Button from '../Button.solid.tsx'
import { BarWeightEditor, StackEditor } from './shared/react-sheet-parts.ts'

function BarWeightSheet(props: { exId: string; cfg?: SlotCfg | null; close: () => void }) {
  const ex = exOr(props.exId)
  return (
    <>
      <h3>Plate loading</h3>
      <div class={`muted small ${exerciseNameClass(ex)}`} style={{ 'margin-bottom': '12px' }}>
        {exerciseNameFor(ex)}
      </div>
      <ReactIsland
        component={BarWeightEditor}
        props={{ ex, cfg: props.cfg, extra: 'Applies to this exercise everywhere, not just this plan.' }}
      />
      <Show when={canHaveStack(ex)}>
        <h4 class="sec">Weight stack</h4>
        <ReactIsland component={StackEditor} props={{ ex }} />
      </Show>
      <Button variant="primary" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}

export const barWeightSheet = (exId: string, cfg?: SlotCfg | null) =>
  openSolidSheet((close) => <BarWeightSheet exId={exId} cfg={cfg} close={close} />)
