/** @jsxImportSource @solidjs/web */
// A note on one set (lib/set-notes.ts): the set menu's Note, or a tap on the note under the row.
// Saved on the row, so it goes with the workout when it is finished, and with the set when the
// set is removed. (migration-plan.md, B1; was SetNoteSheet.tsx.)
import { createEffect, createSignal, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { setNoteOf, withSetNote, SET_NOTE_MAX } from '../../lib/set-notes.ts'
import { createSheetKeyboard } from '../../primitives/create-sheet-keyboard.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'

function SetNote(props: { entryIdx: number; setIdx: number; title?: string; close: () => void }) {
  let noteEl: HTMLTextAreaElement | undefined
  const onNoteFocus = createSheetKeyboard(() => noteEl)
  const row = useStore.select((s) => s.S.active?.entries?.[props.entryIdx]?.sets?.[props.setIdx])
  const had = untrack(() => setNoteOf(row()))
  const [note, setNote] = createSignal(had)

  // The set went away under the sheet (removed, or the workout ended): nothing left to note.
  createEffect(
    () => !row(),
    (gone) => {
      if (gone) props.close()
    },
  )

  const save = (text: string) => {
    useStore.getState().update((s) => {
      const rows = s.active?.entries?.[props.entryIdx]?.sets
      const cur = rows?.[props.setIdx]
      if (rows && cur) rows[props.setIdx] = withSetNote(cur, text)
    }, true)
    props.close()
  }

  return (
    <Show when={row()}>
      <h3>{props.title || 'Set note'}</h3>
      <textarea
        ref={(el) => (noteEl = el)}
        class="input"
        rows={2}
        maxlength={SET_NOTE_MAX}
        value={note()}
        placeholder="Grip slipped, a little twinge, felt easy…"
        aria-label="Set note"
        onFocus={onNoteFocus}
        onInput={(event) => setNote(event.currentTarget.value)}
      />
      <div style={{ height: '18px' }} />
      <Button variant="primary" onClick={() => save(note())}>
        Save
      </Button>
      <Show when={had}>
        <div style={{ height: '8px' }} />
        <Button variant="ghost" class="dim" icon="trash" onClick={() => save('')}>
          Remove note
        </Button>
      </Show>
    </Show>
  )
}

export const setNoteSheet = (entryIdx: number, setIdx: number, title?: string) =>
  openSolidSheet((close) => <SetNote entryIdx={entryIdx} setIdx={setIdx} title={title} close={close} />)
