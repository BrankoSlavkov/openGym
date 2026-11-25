import { useRef, useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { fmtDate } from '../../lib/format.ts'
import { NOTE_MAX } from '../../lib/history.ts'
import Icon from '../Icon.tsx'
import { Button } from '../ui.tsx'
import { useSheetKeyboard } from '../../lib/use-sheet-keyboard.ts'
import { DAY_NOTE_TAGS, DAY_NOTE_LABEL, DAY_NOTE_ICON, dayNoteOf, withDayNote } from '../../lib/day-notes.ts'
import type { DayNoteTag } from '../../lib/domain-types.ts'
import { toast, ui, update } from './shared/store.ts'

// Why a day went without training (#261): one quick pick, a line of text, or both. Saving an
// empty note takes it away (a stamped clear, lib/day-notes.ts withDayNote), and so does Remove.
function DayNote({ iso, close }: { iso: string; close: () => void }) {
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const onNoteFocus = useSheetKeyboard(noteRef)
  const st = useStore((s) => s.S)
  const had = dayNoteOf(st, iso)
  const [tag, setTag] = useState<DayNoteTag | null>(had?.tag || null)
  const [text, setText] = useState(had?.text || '')
  const write = (v: { tag: DayNoteTag | null; text: string } | null) => {
    update((s) => {
      s.dayNotes = withDayNote(s.dayNotes, iso, v)
    })
    close()
  }
  const save = () => {
    const clean = text.trim().slice(0, NOTE_MAX)
    if (!tag && !clean && !had) {
      close()
      return
    }
    write({ tag, text: clean })
    toast(tag || clean ? 'Noted. See you next session!' : 'Note removed')
  }
  const remove = () => {
    write(null)
    toast('Note removed')
  }
  return (
    <>
      <h3>{fmtDate(iso, true)}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Life happens. Leave yourself a note, and the missed-day nudge lets this one go.
      </div>
      <div className="chips" style={{ margin: '0 0 12px' }}>
        {DAY_NOTE_TAGS.map((k) => (
          <button
            key={k}
            className={'chip nocap ichip' + (tag === k ? ' on' : '')}
            aria-pressed={tag === k}
            onClick={() => setTag(tag === k ? null : k)}
          >
            <Icon name={DAY_NOTE_ICON[k]} />
            {DAY_NOTE_LABEL[k]}
          </button>
        ))}
      </div>
      <textarea
        ref={noteRef}
        className="input"
        rows={3}
        maxLength={NOTE_MAX}
        value={text}
        placeholder="Anything else? (optional)"
        onFocus={onNoteFocus}
        onChange={(e) => setText(e.target.value)}
      />
      <div style={{ height: 18 }} />
      <Button variant="primary" onClick={save}>
        Save
      </Button>
      {had && (
        <>
          <div style={{ height: 10 }} />
          <Button variant="ghost" icon="trash" onClick={remove}>
            Remove note
          </Button>
        </>
      )}
    </>
  )
}
export const dayNoteSheet = (iso: string) => ui().openSheet((close) => <DayNote iso={iso} close={close} />)
