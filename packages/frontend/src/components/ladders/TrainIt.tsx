/** @jsxImportSource @solidjs/web */
// Train it (Skill ladders, lib/ladders.ts), in Solid (migration-plan.md, E1; was TrainIt in
// Ladders.tsx): the next rung into a routine of your choice, or a new one, on the Skill ladder rule.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { exOr } from '../../lib/exercises.ts'
import { LADDER_TOP, LADDER_BOTTOM } from '../../lib/progression.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import type { LadderDef } from '../../lib/ladders.ts'
import Icon from '../Icon.solid.tsx'
import { putRung } from './ladders-core.ts'

export default function TrainIt(props: { ladder: LadderDef; rung: number; close: () => void }) {
  const routines = useStore.select((s) => s.S.routines)
  // rung is always a step of the ladder (LadderCard clamps it); '' only satisfies the type.
  const id = createMemo(() => props.ladder.steps[props.rung] ?? '')
  const ex = createMemo(() => exOr(id()))
  const put = (rid: string) => {
    const name = putRung(props.ladder, id(), rid)
    props.close()
    useUI.getState().toast(`${exerciseNameText(ex())} is in ${name}, on the Skill ladder rule.`)
  }
  return (
    <>
      <h3 class={exerciseNameClass(ex())}>{`Train ${exerciseNameFor(ex())}`}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        {`Three sets, from ${LADDER_BOTTOM} up to ${LADDER_TOP} reps. Every set at ${LADDER_TOP} and the next rung is yours.`}
      </div>
      <div class="list">
        <For each={routines()}>
          {(r) => (
            <button type="button" class="item" onClick={() => put(r.id)}>
              <span class="lrow-i">
                <Icon name={glyphOf(r.emoji)} />
              </span>
              <span class="grow">
                <span class="tt">{r.name}</span>
              </span>
              <Show when={r.ex.some((e) => props.ladder.steps.includes(e.id))}>
                <span class="tag">moves up</span>
              </Show>
              <Icon name="plus" class="chev" />
            </button>
          )}
        </For>
        <button type="button" class="item" onClick={() => put('_new')}>
          <span class="lrow-i" style={{ background: 'var(--surface-3)' }}>
            <Icon name="plusCircle" />
          </span>
          <span class="grow">
            <span class="tt">New routine</span>
          </span>
          <Icon name="plus" class="chev" />
        </button>
      </div>
    </>
  )
}
