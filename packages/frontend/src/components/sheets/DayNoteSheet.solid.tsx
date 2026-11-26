/** @jsxImportSource @solidjs/web */
// Why a day went without training (#261): one quick pick, a line of text, or both. Saving an
// empty note takes it away (a stamped clear, lib/day-notes.ts withDayNote), and so does Remove.
// (migration-plan.md, B1; was DayNoteSheet.tsx.)
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { fmtDate } from '../../lib/format.ts'
import { NOTE_MAX } from '../../lib/history.ts'
import { DAY_NOTE_TAGS, DAY_NOTE_LABEL, DAY_NOTE_ICON, dayNoteOf, withDayNote } from '../../lib/day-notes.ts'
import type { DayNoteTag } from '../../lib/domain-types.ts'
import { createSheetKeyboard } from '../../primitives/create-sheet-keyboard.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import { toast, update } from './shared/store.ts'

function DayNote(props: { iso: string; close: () => void }) {
  let noteEl: HTMLTextAreaElement | undefined
  const onNoteFocus = createSheetKeyboard(() => noteEl)
  const st = useStore.select((s) => s.S)
  const had = createMemo(() => dayNoteOf(st(), props.iso))
  const first = untrack(had)
  const [tag, setTag] = createSignal<DayNoteTag | null>(first?.tag || null)
  const [text, setText] = createSignal(first?.text || '')
  const write = (v: { tag: DayNoteTag | null; text: string } | null) => {
    update((s) => {
      s.dayNotes = withDayNote(s.dayNotes, props.iso, v)
    })
    props.close()
  }
  const save = () => {
    const clean = text().trim().slice(0, NOTE_MAX)
    const t = tag()
    if (!t && !clean && !had()) {
      props.close()
      return
    }
    write({ tag: t, text: clean })
    toast(t || clean ? 'Noted. See you next session!' : 'Note removed')
  }
  const remove = () => {
    write(null)
    toast('Note removed')
  }
  return (
    <>
      <h3>{fmtDate(props.iso, true)}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Life happens. Leave yourself a note, and the missed-day nudge lets this one go.
      </div>
      <div class="chips" style={{ margin: '0 0 12px' }}>
        <For each={DAY_NOTE_TAGS}>
          {(k) => (
            <button
              class={['chip nocap ichip', { on: tag() === k }]}
              aria-pressed={tag() === k ? 'true' : 'false'}
              onClick={() => setTag(tag() === k ? null : k)}
            >
              <Icon name={DAY_NOTE_ICON[k]} />
              {DAY_NOTE_LABEL[k]}
            </button>
          )}
        </For>
      </div>
      <textarea
        ref={(el) => (noteEl = el)}
        class="input"
        rows={3}
        maxlength={NOTE_MAX}
        value={text()}
        placeholder="Anything else? (optional)"
        onFocus={onNoteFocus}
        onInput={(e) => setText(e.currentTarget.value)}
      />
      <div style={{ height: '18px' }} />
      <Button variant="primary" onClick={save}>
        Save
      </Button>
      <Show when={had()}>
        <div style={{ height: '10px' }} />
        <Button variant="ghost" icon="trash" onClick={remove}>
          Remove note
        </Button>
      </Show>
    </>
  )
}

export const dayNoteSheet = (iso: string) => openSolidSheet((close) => <DayNote iso={iso} close={close} />)
