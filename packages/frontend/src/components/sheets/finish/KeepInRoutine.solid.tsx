/** @jsxImportSource @solidjs/web */
// Exercises added during a routine's session, offered to that routine for next time (#592). One
// tap adds them with today's setup; leaving the summary without it changes nothing.
// migration-plan.md, B5; was inside FinishSummary.tsx.
import { createSignal, For, Show } from 'solid-js'
import { EXIDX } from '../../../lib/exercises.ts'
import { exerciseNameText } from '../../../lib/format.ts'
import { addToRoutine, type routineAdditions } from '../../../lib/session-routines.ts'
import Icon from '../../Icon.solid.tsx'
import { Button } from '../../ui.solid.ts'
import { ui, updateGet } from '../shared/store.ts'

export type RoutineAddition = ReturnType<typeof routineAdditions>[number]

export default function KeepInRoutine(props: { additions?: RoutineAddition[] }) {
  const [added, setAdded] = createSignal<Record<string, boolean>>({})
  const keep = (a: RoutineAddition) => {
    const n = updateGet((s) =>
      addToRoutine(
        s.routines.find((r) => r.id === a.routineId),
        a.ex,
      ),
    )
    setAdded((x) => ({ ...x, [a.routineId]: true }))
    if (n) ui().toast('Routine updated')
  }
  return (
    <Show when={props.additions?.length}>
      <div style={{ 'text-align': 'start', 'margin-bottom': '14px' }} data-keep-in-routine>
        <h4 class="sec">New in this workout</h4>
        <For each={props.additions}>
          {(a) => (
            <div style={{ 'margin-bottom': '8px' }}>
              <div class="small dim" style={{ 'margin-bottom': '6px' }}>
                {a.ex.map((cfg) => ((ex) => (ex ? exerciseNameText(ex) : cfg.id))(EXIDX[cfg.id])).join(', ')}
              </div>
              <Show
                when={added()[a.routineId]}
                fallback={
                  <Button icon="plusCircle" onClick={() => keep(a)}>
                    {a.ex.length === 1 ? `Add it to “${a.name}”` : `Add them to “${a.name}”`}
                  </Button>
                }
              >
                <div class="small accent row" style={{ gap: '6px' }}>
                  <Icon name="checkCircle" />
                  <span>{`Added to “${a.name}”`}</span>
                </div>
              </Show>
            </div>
          )}
        </For>
      </div>
    </Show>
  )
}
