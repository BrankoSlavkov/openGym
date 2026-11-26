/** @jsxImportSource @solidjs/web */
/* The session note: how the whole workout went, as opposed to how one exercise went. It lives
   on the active session, so buildCompletedWorkout carries it onto the finished workout and it
   shows up again in history, where it stays editable. Written here rather than only after the
   fact because "notes you can write during a workout" is the point; a note you can only add
   once the session is filed is a different, smaller feature. Also the workout's own title.
   migration-plan.md, B4; was SessionNotes.tsx. */
import { createEffect, createMemo, createSignal, onSettled, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { NOTE_MAX } from '../../lib/history.ts'
import { createSheetKeyboard } from '../../primitives/create-sheet-keyboard.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'
import { update } from './shared/store.ts'

/** Whether a session is running; the sheet closes when it ends under it. */
function createActive(close: () => void) {
  const running = useStore.select((s) => !!s.S.active)
  createEffect(
    () => !running(),
    (gone) => {
      if (gone) close()
    },
  )
  return running
}

function SessionNote(props: { close: () => void }) {
  let noteEl: HTMLTextAreaElement | undefined
  const onNoteFocus = createSheetKeyboard(() => noteEl)
  const running = createActive(() => props.close())
  const [note, setNote] = createSignal(untrack(() => useStore.getState().S.active?.note || ''))
  const save = () => {
    const text = note().trim().slice(0, NOTE_MAX)
    update((s) => {
      if (!s.active) return
      if (text) s.active.note = text
      else delete s.active.note
    })
    props.close()
  }
  return (
    <Show when={running()}>
      <h3>Session note</h3>
      <textarea
        ref={(el) => (noteEl = el)}
        class="input"
        rows={4}
        maxlength={NOTE_MAX}
        value={note()}
        placeholder="How the session went as a whole."
        onFocus={onNoteFocus}
        onInput={(e) => setNote(e.currentTarget.value)}
      />
      <div style={{ height: '18px' }} />
      <Button variant="primary" onClick={save}>
        Save
      </Button>
    </Show>
  )
}
export const sessionNoteSheet = () => openSolidSheet((close) => <SessionNote close={close} />)

function RenameWorkout(props: { close: () => void }) {
  let inputEl: HTMLInputElement | undefined
  const onFocus = createSheetKeyboard(() => inputEl)
  const running = createActive(() => props.close())
  const [name, setName] = createSignal(untrack(() => useStore.getState().S.active?.name || ''))
  const trimmed = createMemo(() => name().trim().slice(0, 60))
  const canSave = () => trimmed().length > 0
  const save = () => {
    if (!canSave()) return
    const title = trimmed()
    update((s) => {
      if (!s.active) return
      s.active.name = title
      s.active.customName = true
    })
    props.close()
  }
  onSettled(() => inputEl?.focus())
  return (
    <Show when={running()}>
      <h3>Rename workout</h3>
      <input
        ref={(el) => (inputEl = el)}
        class="input"
        type="text"
        autofocus
        maxlength={60}
        value={name()}
        placeholder="Workout title"
        onFocus={onFocus}
        onInput={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && canSave()) save()
        }}
      />
      <div style={{ height: '18px' }} />
      <Button variant="primary" disabled={!canSave()} onClick={save}>
        Save
      </Button>
    </Show>
  )
}
export const renameWorkoutSheet = () => openSolidSheet((close) => <RenameWorkout close={close} />)
