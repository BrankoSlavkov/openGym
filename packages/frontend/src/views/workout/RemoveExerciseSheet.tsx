/** @jsxImportSource @solidjs/web */
// Which exercise of a superset to remove, in Solid (remove-exercise.tsx draws the React one; the flow
// is remove-exercise-core.ts). In the lazy sheet chunk (components/sheets/solid-sheets.ts).
import { For } from 'solid-js'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Icon from '../../components/Icon.solid.tsx'

export function RemoveExercisePick(props: {
  A: ActiveSession
  unit: number[]
  onPick: (idx: number) => void
  close: () => void
}) {
  const ex = (idx: number) => exOr(props.A.entries[idx]?.id ?? '')
  return (
    <div>
      <h3>Remove exercise</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Which exercise in this superset do you want to remove?
      </div>
      <div class="list">
        <For each={props.unit}>
          {(idx) => (
            <div
              class="item"
              onClick={() => {
                props.close()
                props.onPick(idx)
              }}
            >
              <div class="grow">
                <div class={`tt ${exerciseNameClass(ex(idx))}`}>{exerciseNameFor(ex(idx))}</div>
              </div>
              <Icon name="chevronRight" />
            </div>
          )}
        </For>
      </div>
    </div>
  )
}

export function removeExercisePickSheet(A: ActiveSession, unit: number[], onPick: (idx: number) => void) {
  return openSolidSheet((close) => <RemoveExercisePick A={A} unit={unit} onPick={onPick} close={close} />)
}
