import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { Button } from '../ui.tsx'
import { setNoteOf, withSetNote, SET_NOTE_MAX } from '../../lib/set-notes.ts'
import { useSheetKeyboard } from '../../lib/use-sheet-keyboard.ts'
import { ui } from './shared/store.ts'

// A note on one set (lib/set-notes.ts): the set menu's Note, or a tap on the note under the row.
// Saved on the row, so it goes with the workout when it is finished, and with the set when the
// set is removed.
interface SetNoteProps {
  entryIdx: number
  setIdx: number
  title?: string
  close: () => void
}
function SetNote({ entryIdx, setIdx, title, close }: SetNoteProps) {
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const onNoteFocus = useSheetKeyboard(noteRef)
  const row = useStore((s) => s.S.active?.entries?.[entryIdx]?.sets?.[setIdx])
  const update = useStore((s) => s.update)
  const [had] = useState(() => setNoteOf(row))
  const [note, setNote] = useState(had)

  useEffect(() => {
    if (!row) close()
  }, [!row])
  if (!row) return null

  const save = (text: string) => {
    update((s) => {
      const rows = s.active?.entries?.[entryIdx]?.sets
      const cur = rows?.[setIdx]
      if (rows && cur) rows[setIdx] = withSetNote(cur, text)
    }, true)
    close()
  }

  return (
    <>
      <h3>{title || 'Set note'}</h3>
      <textarea
        ref={noteRef}
        className="input"
        rows={2}
        maxLength={SET_NOTE_MAX}
        value={note}
        placeholder="Grip slipped, a little twinge, felt easy…"
        aria-label="Set note"
        onFocus={onNoteFocus}
        onChange={(event) => setNote(event.target.value)}
      />
      <div style={{ height: 18 }} />
      <Button variant="primary" onClick={() => save(note)}>
        Save
      </Button>
      {had && (
        <>
          <div style={{ height: 8 }} />
          <Button variant="ghost" className="dim" icon="trash" onClick={() => save('')}>
            Remove note
          </Button>
        </>
      )}
    </>
  )
}

export const setNoteSheet = (entryIdx: number, setIdx: number, title?: string) =>
  ui().openSheet((close) => <SetNote entryIdx={entryIdx} setIdx={setIdx} title={title} close={close} />)
