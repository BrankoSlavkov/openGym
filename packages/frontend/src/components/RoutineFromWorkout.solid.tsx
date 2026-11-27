/** @jsxImportSource @solidjs/web */
/* Plan → "Routine from a past workout" (idea by @alexgrandasoto, #1010), in Solid (migration-plan.md,
   C7b; was RoutineFromWorkout.tsx). The same copy as a workout's own Save as routine, offered where
   routines are made, so a history someone imported (or trained without routines) turns into a plan
   in two taps. The newest workout of each name; the routine opens right away to be tidied up. Your
   workouts stay as they are. */
import { createMemo, For, Show } from 'solid-js'
import type { AppState, Workout } from '../lib/domain-types.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtDate, exCount } from '../lib/format.ts'
import { routineSources, saveSessionAsRoutine } from '../lib/session-routines.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import Icon from './Icon.solid.tsx'

function RoutineFromWorkout(props: { close: () => void; onSaved?: (id: string) => void }) {
  const workouts = useStore.select((s) => s.S.workouts)
  const list = createMemo(() => routineSources(workouts()))
  const pick = (w: Workout) => {
    let id: string | null = null
    try {
      useStore.getState().update((s: AppState) => {
        id = saveSessionAsRoutine(s, w, w.name)
      })
    } catch {
      useUI.getState().toast('That workout has no exercises to copy.')
      return
    }
    props.close()
    useUI.getState().toast('Saved as a routine. Your workout stays as it was.')
    if (id && props.onSaved) props.onSaved(id)
  }
  return (
    <>
      <h3>Routine from a past workout</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Pick a workout from your history. Its exercises and sets become a routine you can tweak.
      </div>
      <Show
        when={list().length}
        fallback={<div class="empty">Nothing logged yet. Log a workout and it will show up here.</div>}
      >
        <div class="list rfw-list">
          <For each={list()} keyed={(x) => x.w}>
            {(src) => (
              <button type="button" class="item" onClick={() => pick(src().w)}>
                <span class="grow">
                  <span class="tt">{String(src().w.name || '').trim() || 'Workout'}</span>
                  <span class="ss">
                    {src().w.d ? fmtDate(src().w.d, false, true) + ' · ' : ''}
                    {exCount(src().exercises)}
                  </span>
                </span>
                <Icon name="plus" class="chev" />
              </button>
            )}
          </For>
        </div>
      </Show>
    </>
  )
}

export const routineFromWorkoutSheet = (onSaved?: (id: string) => void) =>
  openSolidSheet((close) => <RoutineFromWorkout close={close} onSaved={onSaved} />)
