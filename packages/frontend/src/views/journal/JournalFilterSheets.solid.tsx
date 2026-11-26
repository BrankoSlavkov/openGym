/** @jsxImportSource @solidjs/web */
import { createSignal, For, onSettled, Show, untrack } from 'solid-js'
import { Button, TextField } from '../../components/ui.solid.ts'
import DateField from '../../components/DateField.solid.tsx'
import { isoOf, todayISO } from '../../lib/format.ts'
import type { JournalFilter } from '../../lib/journal.ts'
import { createSheetKeyboard } from '../../primitives/create-sheet-keyboard.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'

function DatesSheet(props: { filter: JournalFilter; onChange: (filter: JournalFilter) => void; close: () => void }) {
  const [from, setFrom] = createSignal(untrack(() => props.filter.from || ''))
  const [to, setTo] = createSignal(untrack(() => props.filter.to || ''))
  const today = todayISO()
  const back = (days: number) => {
    const d = new Date()
    d.setDate(d.getDate() - days)
    return isoOf(d)
  }
  const pick = (f: string | null, tt: string | null) => {
    props.onChange({ ...props.filter, from: f || undefined, to: tt || undefined })
    props.close()
  }
  const presets = [
    { label: 'Last 30 days', f: back(30) },
    { label: 'Last 3 months', f: back(91) },
    { label: 'This year', f: today.slice(0, 4) + '-01-01' },
  ]
  return (
    <>
      <h3>Dates</h3>
      <div class="chips" style={{ 'flex-wrap': 'wrap', margin: '0 0 14px' }}>
        <For each={presets}>
          {(p) => (
            <button
              type="button"
              class={'chip nocap' + (props.filter.from === p.f && !props.filter.to ? ' on' : '')}
              onClick={() => pick(p.f, null)}
            >
              {p.label}
            </button>
          )}
        </For>
      </div>
      <label class="measure-date">
        <span>From</span>
        <DateField value={from()} max={to() || today} onChange={setFrom} label="From" />
      </label>
      <label class="measure-date">
        <span>To</span>
        <DateField value={to()} max={today} onChange={setTo} label="To" />
      </label>
      <div style={{ height: '8px' }} />
      <Button variant="primary" onClick={() => pick(from(), to())}>
        Show these days
      </Button>
      <Show when={props.filter.from || props.filter.to}>
        <>
          <div style={{ height: '8px' }} />
          <Button variant="ghost" onClick={() => pick(null, null)}>
            Any day
          </Button>
        </>
      </Show>
    </>
  )
}

interface FolderNameProps {
  initial?: string
  title: string
  onSave: (name: string) => void
  close: () => void
}
function FolderName(props: FolderNameProps) {
  const [name, setName] = createSignal(untrack(() => props.initial ?? ''))
  let input: HTMLInputElement | undefined
  const onFocus = createSheetKeyboard(() => input)
  onSettled(() => {
    input?.focus()
  })
  const ok = () => name().trim().length > 0
  const save = () => {
    if (ok()) {
      props.onSave(name().trim().slice(0, 40))
      props.close()
    }
  }
  return (
    <>
      <h3>{props.title}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        A folder is a saved filter: a note that matches turns up in it, nothing gets moved.
      </div>
      <TextField
        ref={(el) => (input = el)}
        value={name()}
        maxlength={40}
        placeholder="Like “Shoulder niggles”"
        onFocus={onFocus}
        onInput={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save()
        }}
      />
      <div style={{ height: '14px' }} />
      <Button variant="primary" disabled={!ok()} onClick={save}>
        Save
      </Button>
    </>
  )
}
export const folderNameSheet = (opts: Omit<FolderNameProps, 'close'>) =>
  openSolidSheet((close) => <FolderName {...opts} close={close} />)

export const datesSheet = (filter: JournalFilter, onChange: (filter: JournalFilter) => void) =>
  openSolidSheet((close) => <DatesSheet filter={filter} onChange={onChange} close={close} />)
