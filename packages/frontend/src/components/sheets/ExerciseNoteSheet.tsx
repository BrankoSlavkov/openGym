import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { exOr } from '../../lib/exercises.ts'
import { activeGym, gymLabel } from '../../lib/gym-inventory.ts'
import { NOTE_MAX } from '../../lib/history.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import Icon from '../Icon.tsx'
import { Button, Switch, Row } from '../ui.tsx'
import { useSheetKeyboard } from '../../lib/use-sheet-keyboard.ts'
import { gymNoteText, withGymNote } from '../../lib/journal.ts'
import { ui } from './shared/store.ts'

/* ============================ exercise notes ============================
   Two notes, one sheet, because from the user's side it is one question — "what do I want to
   remember about this exercise?" — with two different lifetimes:

     · today's note belongs to this session and is stored on the workout entry. It is history:
       what happened, how it felt. The PIN is the user saying "this one is for next time", which
       only they can know at the moment of writing — see pinnedNoteFor.
     · the standing note belongs to the exercise itself and lives in S.exNotes. Seat height, pin
       position, a form cue. True every session, so it is shown every session and never expires.

   A routine's own `note` (a plan's instruction for this exercise) is edited in the config sheet
   and is deliberately not here: it belongs to the plan, not to the day or to the movement. */
function ExerciseNote({ entryIdx, close }: { entryIdx: number; close: () => void }) {
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const onNoteFocus = useSheetKeyboard(noteRef)
  const st = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const A = st.active
  const editing = !!A?.editingWorkoutId
  const entry = A ? A.entries[entryIdx] : null
  // An entry of a running session always has its exercise id.
  const eid = entry?.id ?? ''
  const ex = entry ? exOr(eid) : null
  const [note, setNote] = useState(entry?.note || '')
  const [pin, setPin] = useState(!!entry?.notePin)
  const [standing, setStanding] = useState(entry ? st.exNotes?.[eid] || '' : '')
  // Only true at one gym ("seat 4" on that brand of machine): pinned at the active gym (lib/journal.ts).
  const gym = !editing ? activeGym(st) : null
  const [atGym, setAtGym] = useState(gym && entry ? gymNoteText(st, gym.id, eid) : '')
  useEffect(() => {
    if (!entry) close()
  }, [!entry])
  if (!entry) return null

  const save = () => {
    const today = note.trim().slice(0, NOTE_MAX)
    const always = standing.trim().slice(0, NOTE_MAX)
    update((s) => {
      const e = s.active?.entries?.[entryIdx]
      if (e) {
        if (today) {
          e.note = today
          if (pin) e.notePin = true
          else delete e.notePin
        } else {
          delete e.note
          delete e.notePin
        }
      }
      if (!editing) {
        s.exNotes = s.exNotes || {}
        if (always) s.exNotes[eid] = always
        else delete s.exNotes[eid]
      }
      if (gym && atGym.trim() !== gymNoteText(st, gym.id, eid)) s.gymNotes = withGymNote(s.gymNotes, gym.id, eid, atGym)
    })
    close()
  }

  return (
    <>
      <h3 className={exerciseNameClass(ex)}>{exerciseNameFor(ex)}</h3>
      <div className="small muted" style={{ marginBottom: 6 }}>
        This session
      </div>
      <textarea
        ref={noteRef}
        className="input"
        rows={3}
        maxLength={NOTE_MAX}
        value={note}
        placeholder="How it went, what to change. Saved with today’s workout."
        onFocus={onNoteFocus}
        onChange={(e) => setNote(e.target.value)}
      />
      <div style={{ height: 10 }} />
      <div className="sect-b">
        <Row
          icon="pin"
          iconTint="var(--yellow)"
          title="Show this next time"
          subtitle="Brings it up again the next time you train this exercise."
        >
          <Switch checked={pin} onChange={setPin} disabled={!note.trim()} />
        </Row>
      </div>
      {!editing && (
        <>
          <div style={{ height: 18 }} />
          <div className="small muted" style={{ marginBottom: 6 }}>
            Always for this exercise
          </div>
          <textarea
            className="input"
            rows={2}
            maxLength={NOTE_MAX}
            value={standing}
            placeholder="Seat height, pin position, a form cue. Shown every session."
            onChange={(e) => setStanding(e.target.value)}
          />
        </>
      )}
      {gym && (
        <>
          <div style={{ height: 18 }} />
          <div className="small muted" style={{ marginBottom: 6 }}>
            <Icon name="mapPin" style={{ marginInlineEnd: 4, verticalAlign: '-2px' }} />
            {`Only at ${gymLabel(gym)}`}
          </div>
          <textarea
            className="input"
            rows={2}
            maxLength={NOTE_MAX}
            value={atGym}
            placeholder="The machine here, the rack you like. Shown when you train at this gym."
            onChange={(e) => setAtGym(e.target.value)}
          />
        </>
      )}
      <div style={{ height: 18 }} />
      <Button variant="primary" onClick={save}>
        Save
      </Button>
    </>
  )
}
export const exerciseNoteSheet = (entryIdx: number) =>
  ui().openSheet((close) => <ExerciseNote entryIdx={entryIdx} close={close} />)
