/** @jsxImportSource @solidjs/web */
// A routine's editor (Plan → a routine), in Solid (migration-plan.md, D8). The pieces live in
// ./routine-edit/: the header, the settings, one row per exercise, the coverage and the actions;
// every change is routine-edits.ts, the drag is create-routine-reorder.solid.ts.
import { createEffect, createMemo, For, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { nav } from '../lib/nav.ts'
import { exOr } from '../lib/exercises.ts'
import { activeProfile, exAvailable } from '../lib/equipment.ts'
import { supersetUnits } from '../lib/history.ts'
import { circuitOf } from '../lib/circuit.ts'
import Icon from '../components/Icon.solid.tsx'
import { Button } from '../components/ui.solid.ts'
import { workoutControls } from '../lib/workout-controls.ts'
import type { ScreenProps } from '../shell/solid-views.ts'
import { createRoutineReorder } from './routine-edit/create-routine-reorder.solid.ts'
import { routineEdits, routineTypeOf } from './routine-edit/routine-edits.ts'
import RoutineHeader from './routine-edit/RoutineHeader.solid.tsx'
import RoutineSettings from './routine-edit/RoutineSettings.solid.tsx'
import RoutineExerciseRow from './routine-edit/RoutineExerciseRow.solid.tsx'
import RoutineCoverage from './routine-edit/RoutineCoverage.solid.tsx'
import RoutineActions from './routine-edit/RoutineActions.solid.tsx'

export default function RoutineEdit(props: Partial<ScreenProps>) {
  // No id finds no routine, which sends you back to Plan like an unknown one.
  const id = () => props.params?.id ?? ''
  const S = useStore.select((s) => s.S)
  const r = createMemo(() => S().routines.find((x) => x.id === id()))
  const found = createMemo(() => !!r())
  createEffect(found, (ok) => {
    if (!ok) nav('/plan')
  })
  const edits = createMemo(() => routineEdits(id()))
  const reorder = createRoutineReorder(r, (sourceIndex, targetSlot) => edits().drop(sourceIndex, targetSlot))

  const ex = () => r()?.ex ?? []
  const units = createMemo(() => supersetUnits(ex()))
  // A group is a superset of two or more, or a circuit of any size (a one-exercise EMOM).
  const groups = createMemo(() => units().filter((u) => u.length > 1 || !!circuitOf(ex(), u)))
  const unitFirst = createMemo(() => new Set(groups().map((u) => u[0])))
  const inSS = createMemo(() => new Set(groups().flat()))
  // Each superset gets a letter and each member its place in the round (A1, A2, B1…), so the
  // order you do them in reads off the list (#293).
  const ssPos = createMemo(() => {
    const pos = new Map<number, string>()
    groups().forEach((u, k) => u.forEach((idx, n) => pos.set(idx, String.fromCharCode(65 + (k % 26)) + (n + 1))))
    return pos
  })
  const unitOf = createMemo(() => new Map(units().flatMap((u) => u.map((idx): [number, number[]] => [idx, u]))))
  const routineType = createMemo(() => routineTypeOf(ex()))
  const profile = createMemo(() => activeProfile(S()))
  const missingCount = createMemo(() => (profile() ? ex().filter((e) => !exAvailable(S(), exOr(e.id))).length : 0))
  const swipe = createMemo(() => workoutControls(S()).swipeSets)

  return (
    <Show when={r()}>
      {(routine) => (
        <div class="narrow">
          <RoutineHeader r={routine()} id={id()} editRoutine={edits().editRoutine} />

          <RoutineSettings
            r={routine()}
            S={S()}
            routineType={routineType()}
            pickRoutineType={(v) => edits().pickRoutineType(v)}
            editRoutine={edits().editRoutine}
          />

          <Show when={missingCount() > 0}>
            <div class="card" style={{ 'margin-bottom': '16px', 'border-color': 'var(--orange)' }}>
              <div class="row" style={{ gap: '8px', 'align-items': 'center' }}>
                <Icon name="warning" style={{ color: 'var(--orange)' }} />
                <div class="small">
                  {`${missingCount()} of ${routine().ex.length} exercises need equipment outside "${profile()?.name}"`}
                </div>
              </div>
            </div>
          </Show>

          {/* "Add exercise" heads the list (v1.3.11): with it under the last exercise, a long routine
            had to be scrolled to the bottom before anything could be added. */}
          <div class="row between plan-sec-h routine-ex-h">
            <h4 class="sec">Exercises</h4>
            <Button
              size="sm"
              variant="tinted"
              icon="plus"
              data-tour="routine-add"
              onClick={() => edits().addExercise()}
            >
              Add exercise
            </Button>
          </div>
          <Show
            when={routine().ex.length}
            fallback={
              <div class="empty">
                <div class="ico">
                  <Icon name="dumbbell" />
                </div>
                No exercises yet. Add your first one!
              </div>
            }
          >
            <div ref={reorder.listRef} class={'list routine-list' + (reorder.drag() ? ' is-reordering' : '')}>
              {/* One row per place, as React's key={i}: update() copies the routine afresh on every
                change, so keying by the slot objects would rebuild every row on each edit. */}
              <For each={routine().ex} keyed={false}>
                {(e, i) => (
                  <RoutineExerciseRow
                    r={routine()}
                    e={e()}
                    i={i}
                    S={S()}
                    profile={!!profile()}
                    inSS={inSS().has(i)}
                    ssPos={ssPos().get(i)}
                    unitFirst={unitFirst().has(i)}
                    unit={unitOf().get(i)}
                    drag={reorder.drag()}
                    swipe={swipe()}
                    lifted={reorder.lifted}
                    edits={edits()}
                  />
                )}
              </For>
              <Show when={reorder.drag()}>
                {(drag) => (
                  <div
                    class="routine-drop-indicator"
                    data-testid="routine-drop-indicator"
                    aria-hidden="true"
                    style={{ top: `${drag().indicatorTop}px` }}
                  />
                )}
              </Show>
            </div>
          </Show>

          {/* Coverage of the routine as planned, so a gap shows up while you're building it
            rather than after a month of training around it. */}
          <Show when={routine().ex.length > 0}>
            <RoutineCoverage r={routine()} />
          </Show>

          <div class="small dim row" style={{ margin: '10px 2px', gap: '5px' }}>
            <Icon name="link" style={{ 'font-size': 'var(--fs-footnote)' }} />
            Tap the link button on an exercise to superset it with the one above. You’ll do them back-to-back.
          </div>
          <RoutineActions r={routine()} id={id()} />
        </div>
      )}
    </Show>
  )
}
