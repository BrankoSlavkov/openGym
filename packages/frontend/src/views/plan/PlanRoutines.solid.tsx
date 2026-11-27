/** @jsxImportSource @solidjs/web */
// Plan → Routines (migration-plan.md, C7a): every routine, in folders with the starred ones first;
// behind Edit, a flat list to reorder and delete.
import { createSignal, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { createListReorder } from '../../primitives/create-list-reorder.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../../components/Icon.solid.tsx'
import EmptyState from '../../components/EmptyState.solid.tsx'
import { Button } from '../../components/ui.solid.ts'
import { starterPlanSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { styles } from '../Plan.styles.ts'
import { newRoutine, routineSub } from './plan-model.ts'
import { deleteRoutineWithUndo } from './plan-undo.ts'
import RoutineGroups from './RoutineGroups.solid.tsx'

export default function PlanRoutines() {
  const S = useStore.select((s) => s.S)
  const routines = () => S().routines
  const [edit, setEdit] = createSignal(false)
  // The order of this list is the order of `S.routines`, and every other screen reads the same
  // array (the Start screen, the day sheets, the routine pickers), so moving a routine here moves
  // it everywhere (#142). Reordering lives behind Edit, like on an iPhone.
  const reorder = createListReorder(
    () => routines().length,
    (from, to) =>
      useStore.getState().update((s) => {
        if (to < 0 || to >= s.routines.length) return
        const [m] = s.routines.splice(from, 1)
        if (m) s.routines.splice(to, 0, m)
      }),
  )

  return (
    <>
      <div class="row between plan-sec-h plan-routines-bar">
        <Show when={routines().length > 0} fallback={<span />}>
          <button class="plan-textbtn" aria-pressed={edit() ? 'true' : 'false'} onClick={() => setEdit((e) => !e)}>
            {edit() ? 'Done' : 'Edit'}
          </button>
        </Show>
        <Button size="sm" variant="tinted" icon="plus" data-tour="plan-new" onClick={newRoutine}>
          New routine
        </Button>
      </div>
      <Show
        when={routines().length}
        fallback={
          <EmptyState icon="clipboard" title="No routines yet." text="Make one, or grab the starter plan to get going.">
            <Button variant="tinted" icon="clipboard" onClick={starterPlanSheet}>
              Load starter plan
            </Button>
          </EmptyState>
        }
      >
        <Show when={edit()} fallback={<RoutineGroups />}>
          <div class="list routine-list plan-routines is-editing" ref={reorder.listRef}>
            <For each={routines()} keyed={(r) => r.id}>
              {(r, i) => (
                <div data-reorder-row="" class="item plan-routine" style={reorder.rowStyle(i())}>
                  {/* The same delete as RoutineEdit's "Delete routine" button (lib/routines.js), with
                    an Undo in place of its confirm (v1.3.11). */}
                  <button
                    {...sx('plan-minus', styles.planMinus)}
                    aria-label={`Delete ${r().name}`}
                    title="Delete routine"
                    onClick={() => deleteRoutineWithUndo(r().id)}
                  >
                    <Icon name="minus" />
                  </button>
                  <span class="lrow-i">
                    <Icon name={glyphOf(r().emoji)} />
                  </span>
                  <div class="grow">
                    <div class="tt">{r().name}</div>
                    <div class="ss">{routineSub(S(), r(), true)}</div>
                  </div>
                  <Show when={routines().length > 1}>
                    <button
                      {...sx('plan-handle', styles.planHandle)}
                      aria-label={`Move ${r().name}`}
                      title="Drag to reorder"
                      {...reorder.handle(i)}
                    >
                      <Icon name="chevronsUpDown" />
                    </button>
                  </Show>
                </div>
              )}
            </For>
          </div>
        </Show>
        <p class="sect-f">
          {edit()
            ? 'Drag to reorder. Tap the minus to delete.'
            : 'Tap a routine to edit it. Reorder and delete are behind Edit.'}
        </p>
      </Show>
    </>
  )
}
