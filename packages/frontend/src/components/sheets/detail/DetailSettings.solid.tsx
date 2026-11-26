/** @jsxImportSource @solidjs/web */
// The detail sheet's per-exercise settings: weight unit, the gym split, plate loading and the weight
// stack for rep work, and what a dumbbell weight means (S.dbLoad, stamped like the loading above; a
// routine can still pick its own on the exercise's settings). The unit and gym-split rows are still
// React (B7), drawn through islands; the loading editors are Solid (B3). migration-plan.md, B4.
import { createMemo, Show } from 'solid-js'
import type { AppState, DbLoadMode } from '../../../lib/domain-types.ts'
import { canHaveStack, dbLoadFor, isBellEx, withDbLoad } from '../../../lib/dumbbells.ts'
import { modeOf } from '../../../lib/history.ts'
import { ReactIsland } from '../../../solid/ReactIsland.solid.tsx'
import BarWeightEditor from '../config/BarWeightEditor.solid.tsx'
import DbLoadPicker from '../config/DbLoadPicker.solid.tsx'
import StackEditor from '../config/StackEditor.solid.tsx'
import { ExUnitRow, GymSplitRow } from '../shared/react-sheet-parts.ts'
import { type Ex, update } from '../shared/store.ts'

export default function DetailSettings(props: { ex: Ex; st: AppState }) {
  const dbLoad = createMemo(() => dbLoadFor(props.st, props.ex.id))
  const pickDbLoad = (v: DbLoadMode) =>
    update((s) => {
      s.dbLoad = withDbLoad(s.dbLoad, props.ex.id, v)
    })
  return (
    <>
      <Show when={modeOf({ id: props.ex.id }) === 'reps'}>
        <div data-tour="ex-unit">
          <h4 class="sec">Weight unit</h4>
          <ReactIsland component={ExUnitRow} props={{ ex: props.ex }} />
        </div>
        <ReactIsland component={GymSplitRow} props={{ ex: props.ex }} />
        <h4 class="sec">Plate loading</h4>
        <BarWeightEditor
          ex={props.ex}
          extra="You still log the total weight. This only feeds the plate line under each set."
        />
        <Show when={canHaveStack(props.ex)}>
          <h4 class="sec">Weight stack</h4>
          <StackEditor ex={props.ex} />
        </Show>
      </Show>
      <Show when={isBellEx(props.ex)}>
        <h4 class="sec">Weight means</h4>
        <DbLoadPicker ex={props.ex} value={dbLoad()} onChange={pickDbLoad} />
      </Show>
    </>
  )
}
