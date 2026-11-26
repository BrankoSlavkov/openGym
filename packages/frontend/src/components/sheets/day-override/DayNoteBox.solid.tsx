/** @jsxImportSource @solidjs/web */
// The day sheet's note row (#261): the note there is, or a way to add one (migration-plan.md, B2).
import { Show } from 'solid-js'
import { DAY_NOTE_ICON, DAY_NOTE_LABEL, type dayNoteOf } from '../../../lib/day-notes.ts'
import { tappable } from '../../../solid/tappable.ts'
import Icon from '../../Icon.solid.tsx'

type Note = ReturnType<typeof dayNoteOf>
const noteLabel = (n: NonNullable<Note>) => (n.tag ? DAY_NOTE_LABEL[n.tag] : 'Day note')

export default function DayNoteBox(props: { note: Note; onOpen: () => void }) {
  return (
    <div class="day-note" style={{ 'margin-bottom': '14px' }}>
      <div class="item day-note-row" {...tappable(() => props.onOpen())}>
        <span class="lrow-i" style={{ background: 'var(--surface-3)' }}>
          <Icon name={props.note?.tag ? DAY_NOTE_ICON[props.note.tag] : 'note'} />
        </span>
        <div class="grow">
          <Show when={props.note} fallback={<div class="tt">Add a note for this day</div>}>
            {(note) => (
              <>
                <div class="tt">{noteLabel(note())}</div>
                <Show when={note().text}>
                  <div class="ss" style={{ 'white-space': 'pre-wrap' }}>
                    {note().text}
                  </div>
                </Show>
              </>
            )}
          </Show>
        </div>
        <Icon name={props.note ? 'pencil' : 'plus'} class="chev" />
      </div>
    </div>
  )
}
