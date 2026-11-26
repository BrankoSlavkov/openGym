/** @jsxImportSource @solidjs/web */
// The exercise config sheet's gear (migration-plan.md, B7): what a dumbbell weight means for this
// slot (cfg.dbLoad), and the per-exercise settings that write straight to the profile: the weight
// unit, the gym split, plate loading and the weight stack.
import { Show } from 'solid-js'
import { canHaveStack, dbLoadFor, isBellEx } from '../../../lib/dumbbells.ts'
import type { DbLoadMode } from '../../../lib/domain-types.ts'
import BarWeightEditor from '../config/BarWeightEditor.solid.tsx'
import DbLoadPicker from '../config/DbLoadPicker.solid.tsx'
import ExUnitRow from '../config/ExUnitRow.solid.tsx'
import GymSplitRow from '../config/GymSplitRow.solid.tsx'
import StackEditor from '../config/StackEditor.solid.tsx'
import type { ExConfigModel } from './create-ex-config.solid.ts'

export default function GearFields(props: { m: ExConfigModel }) {
  const m = props.m
  // Picking what the exercise already means drops the key, so the slot follows the exercise's default again.
  const pickDbLoad = (v: DbLoadMode) => {
    const own = dbLoadFor(m.st(), m.ex.id)
    m.setC((x) => ({ ...x, dbLoad: v === own ? undefined : v }))
  }
  return (
    <>
      <Show when={isBellEx(m.ex) && !m.bw() && m.mode() !== 'cardio'}>
        <h4 class="sec">Weight means</h4>
        <DbLoadPicker
          ex={m.ex}
          cfg={m.c()}
          value={dbLoadFor(m.st(), { ...m.c(), id: m.ex.id })}
          onChange={pickDbLoad}
        />
      </Show>
      {/* What is typed above is held in the unit on screen; a switch converts it with the unit. */}
      <Show when={!m.cardio()}>
        <h4 class="sec">Weight unit</h4>
        <ExUnitRow ex={m.ex} onChange={m.unitChanged} />
        <GymSplitRow ex={m.ex} />
      </Show>
      {/* How the weight is plate-loaded and what the bar weighs: per exercise, not per plan, so it
        writes straight to S.barWeights/S.loadKind. */}
      <Show when={m.mode() === 'reps'}>
        <h4 class="sec">Plate loading</h4>
        <BarWeightEditor ex={m.ex} cfg={m.c()} extra="Applies to this exercise everywhere, not just this plan." />
        <Show when={canHaveStack(m.ex) && !m.bw()}>
          <h4 class="sec">Weight stack</h4>
          <StackEditor ex={m.ex} />
        </Show>
      </Show>
    </>
  )
}
