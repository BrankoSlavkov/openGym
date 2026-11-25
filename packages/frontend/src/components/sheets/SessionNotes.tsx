import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { NOTE_MAX } from '../../lib/history.ts'
import { Button } from '../ui.tsx'
import { useSheetKeyboard } from '../../lib/use-sheet-keyboard.ts'
import { ui } from './shared/store.ts'

/* The session note: how the whole workout went, as opposed to how one exercise went. It lives
   on the active session, so buildCompletedWorkout carries it onto the finished workout and it
   shows up again in history — where it stays editable. Written here rather than only after the
   fact because "notes you can write during a workout" is the point; a note you can only add
   once the session is filed is a different, smaller feature. */
function SessionNote({ close }: { close: () => void }) {
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const onNoteFocus = useSheetKeyboard(noteRef)
  const st = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const A = st.active
  const [note, setNote] = useState(A?.note || '')
  useEffect(() => {
    if (!A) close()
  }, [!A])
  if (!A) return null

  const save = () => {
    const text = note.trim().slice(0, NOTE_MAX)
    update((s) => {
      if (!s.active) return
      if (text) s.active.note = text
      else delete s.active.note
    })
    close()
  }

  return (
    <>
      <h3>Session note</h3>
      <textarea
        ref={noteRef}
        className="input"
        rows={4}
        maxLength={NOTE_MAX}
        value={note}
        placeholder="How the session went as a whole."
        onFocus={onNoteFocus}
        onChange={(e) => setNote(e.target.value)}
      />
      <div style={{ height: 18 }} />
      <Button variant="primary" onClick={save}>
        Save
      </Button>
    </>
  )
}
export const sessionNoteSheet = () => ui().openSheet((close) => <SessionNote close={close} />)

function RenameWorkout({ close }: { close: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const onFocus = useSheetKeyboard(inputRef)
  const st = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const A = st.active
  const [name, setName] = useState(A?.name || '')
  useEffect(() => {
    if (!A) close()
  }, [!A])
  if (!A) return null

  const trimmed = name.trim().slice(0, 60)
  const canSave = trimmed.length > 0

  const save = () => {
    if (!canSave) return
    update((s) => {
      if (!s.active) return
      s.active.name = trimmed
      s.active.customName = true
    })
    close()
  }

  return (
    <>
      <h3>Rename workout</h3>
      <input
        ref={inputRef}
        className="input"
        type="text"
        autoFocus
        maxLength={60}
        value={name}
        placeholder="Workout title"
        onFocus={onFocus}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && canSave) save()
        }}
      />
      <div style={{ height: 18 }} />
      <Button variant="primary" disabled={!canSave} onClick={save}>
        Save
      </Button>
    </>
  )
}
export const renameWorkoutSheet = () => ui().openSheet((close) => <RenameWorkout close={close} />)
