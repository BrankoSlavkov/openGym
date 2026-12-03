/** @jsxImportSource @solidjs/web */
// Skill ladders (lib/ladders.ts), in Solid (migration-plan.md, E1; the React Ladders.tsx is gone):
// bodyweight chains from easier to harder. Exercises → Ladders lists each one with the rungs you
// reached, and Train it puts the next rung into a routine on the Skill ladder rule
// (lib/progression.ts), which names the rung after it once every set hits the top. Your own chains
// are made and edited here too.
import { createMemo, For } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { allLadders, type LadderDef } from '../../lib/ladders.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'
import LadderCard from './LadderCard.solid.tsx'
import LadderEditor from './LadderEditor.solid.tsx'
import { ladderKey } from './ladders-core.ts'

const edit = (l: LadderDef | null) => openSolidSheet((close) => <LadderEditor ladder={l} close={close} />)

function LaddersSheet() {
  const own = useStore.select((s) => s.S.ladders)
  const workouts = useStore.select((s) => s.S.workouts)
  const ladders = createMemo(() => allLadders({ ladders: own() }))
  return (
    <div class="ladders">
      <h3 style={{ 'margin-bottom': '2px' }}>Skill ladders</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        Bodyweight moves from easier to harder. Own every set at the top of the range and the next rung is yours.
      </div>
      <For each={ladders()} keyed={ladderKey}>
        {(l) => <LadderCard workouts={workouts()} ladder={l()} onEdit={edit} />}
      </For>
      <Button variant="tinted" icon="plus" onClick={() => edit(null)}>
        Make your own ladder
      </Button>
    </div>
  )
}

export const laddersSheet = () => openSolidSheet(() => <LaddersSheet />)
