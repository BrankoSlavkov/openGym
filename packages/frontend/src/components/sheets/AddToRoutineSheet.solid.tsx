/** @jsxImportSource @solidjs/web */
/* ============================ add to routine ============================ */
// Pick a routine for an exercise, then its sets, reps and weight in the exercise config (still React,
// B7). migration-plan.md, B1; was AddToRoutineSheet.tsx.
import { For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { exerciseNameText, uid, exCount } from '../../lib/format.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nav } from '../../lib/nav.ts'
import { glyphOf, DEFAULT_GLYPH } from '../../lib/glyphs.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { tappable } from '../../solid/tappable.ts'
import Icon from '../Icon.solid.tsx'
import { exConfigSheet } from './shared/react-sheet-parts.ts'
import { type Ex, S, toast, update } from './shared/store.ts'

function pick(ex: Ex, rid: string, close: () => void) {
  close()
  const isNew = rid === '_new'
  const before = S().routines.find((x) => x.id === rid)
  exConfigSheet(
    ex,
    null,
    (cfg) => {
      update((s) => {
        const made: Routine = { id: uid(), name: 'New routine', emoji: DEFAULT_GLYPH, ex: [] }
        const r = isNew ? made : s.routines.find((x) => x.id === rid)
        if (isNew) s.routines.push(made)
        if (r) r.ex.push({ ...cfg, id: ex.id })
      })
      const r = isNew ? S().routines[S().routines.length - 1] : before
      toast(`“${exerciseNameText(ex)}” added to ${r ? r.name : 'routine'}`)
      if (isNew && r) nav('/plan/r/' + r.id)
    },
    null,
    isNew ? null : before,
  )
}

function AddToRoutine(props: { ex: Ex; close: () => void }) {
  const routines = useStore.select((s) => s.S.routines)
  return (
    <>
      <h3 class={exerciseNameClass(props.ex)}>{`Add “${exerciseNameFor(props.ex)}”`}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Pick a routine. Sets, reps and weight come next.
      </div>
      <div class="list">
        <For each={routines()}>
          {(r) => (
            <div class="item" {...tappable(() => pick(props.ex, r.id, props.close))}>
              <span class="lrow-i">
                <Icon name={glyphOf(r.emoji)} />
              </span>
              <div class="grow">
                <div class="tt">{r.name}</div>
                <div class="ss">{exCount(r.ex.length)}</div>
              </div>
              <Show when={r.ex.some((e) => e.id === props.ex.id)}>
                <span class="tag">already in</span>
              </Show>
              <Icon name="plus" class="chev" />
            </div>
          )}
        </For>
        <div class="item" {...tappable(() => pick(props.ex, '_new', props.close))}>
          <span class="lrow-i" style={{ background: 'var(--surface-3)' }}>
            <Icon name="plusCircle" />
          </span>
          <div class="grow">
            <div class="tt">New routine</div>
            <div class="ss">Create one and start with this exercise</div>
          </div>
          <Icon name="plus" class="chev" />
        </div>
      </div>
    </>
  )
}

export const addToRoutineSheet = (ex: Ex) => openSolidSheet((close) => <AddToRoutine ex={ex} close={close} />)
