// Leaving the editor of a saved workout: save, delete when nothing is left, or the save prompt.
// A plain module (migration-plan.md, B5; was WorkoutEditExit.tsx) so the shell's route guard and
// the finish flow decide at once; only the prompts are Solid sheets, from the lazy chunk.
import { useStore } from '../../../store/useStore.ts'
import { useUI } from '../../../store/useUI.ts'
import { nav } from '../../../lib/nav.ts'
import { editLeftEmpty, editedRecord, editChangesNothing } from '../../../lib/session-edit.ts'
import { mediaGoesToo } from '../shared/media-goes-too.ts'
import { S, toast } from '../shared/store.ts'
import { withSolidSheets } from '../solid-sheets-lazy.ts'

export function saveWorkoutEdits(onExit = () => nav('/history')) {
  // A save decision left open after the editor already closed (a second prompt from a route
  // exit that raced the first save) has nothing to save or delete: it only finishes leaving.
  if (!S().active?.editingWorkoutId) {
    onExit()
    return
  }
  // An edit that unticked or removed every set would save a workout with nothing in it, which
  // the history would still list and count as a training day. Deleting it is what that edit
  // means; Keep editing goes back to the sets.
  if (editLeftEmpty(S().active)) {
    const message =
      'No sets are left in this workout, so there is nothing to save. Delete it from your history?' +
      mediaGoesToo(editedRecord(S()))
    withSolidSheets((m) =>
      m.confirmSheet({
        title: 'Delete workout?',
        message,
        confirmText: 'Delete workout',
        cancelText: 'Keep editing',
        danger: true,
        onConfirm: () => {
          useStore.getState().deleteHistoryEdit()
          useUI.getState().stopRest()
          useUI.getState().stopWork()
          toast('Workout deleted')
          onExit()
        },
      }),
    )
    return
  }
  try {
    useStore.getState().saveHistoryEdit()
    useUI.getState().stopRest()
    useUI.getState().stopWork()
    toast('Workout updated')
    onExit()
  } catch (error) {
    toast(error instanceof Error ? error.message : String(error))
  }
}

// The one save prompt that may be open: { id, onExit }. Closing the editor and a route exit
// can both ask in the same moment (the X, then the route change its tap set off); a second
// prompt stacked under the first came back after Save changes and asked all over again
// (QA 10-06). The second ask now joins the open prompt and only says where to go after it.
// `id` is PENDING while the sheets' chunk loads (the first prompt of a session), which counts as open.
const PENDING = Symbol('pending')
interface SavePrompt {
  id: string | typeof PENDING | null
  onExit: () => void
}
let savePrompt: SavePrompt | null = null
const promptOpen = (): boolean => {
  const open = savePrompt
  if (!open) return false
  return open.id === PENDING || useUI.getState().sheets.some((x) => x.id === open.id)
}

export function exitWorkoutEdit(onExit = () => nav('/history')) {
  if (!S().active?.editingWorkoutId) {
    onExit()
    return
  }
  if (savePrompt && promptOpen()) {
    savePrompt.onExit = onExit
    return
  }
  const prompt: SavePrompt = { id: PENDING, onExit }
  const done = () => prompt.onExit()
  const leave = () => {
    // A stale prompt's Don't save must not throw away whatever is in S.active by now.
    if (!S().active?.editingWorkoutId) {
      done()
      return
    }
    useStore.getState().discardHistoryEdit()
    useUI.getState().stopRest()
    useUI.getState().stopWork()
    done()
  }
  // Nothing to save: closing just closes, as it does for a workout only looked at.
  if (editChangesNothing(S())) {
    leave()
    return
  }
  savePrompt = prompt
  withSolidSheets((m) => {
    prompt.id = m.saveEditsPromptSheet({ onSave: () => saveWorkoutEdits(done), onLeave: leave })?.id ?? null
  })
}
