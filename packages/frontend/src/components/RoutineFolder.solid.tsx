/** @jsxImportSource @solidjs/web */
// A routine's folder (lib/routine-folders.ts): the row in the routine editor and the sheet it
// opens, one field with the folders already in use as chips to tap, and No folder.
// In Solid (migration-plan.md, C7a; was RoutineFolder.tsx).
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { cleanFolder, folderOf, foldersOf, FOLDER_MAX } from '../lib/routine-folders.ts'
import { createSheetKeyboard } from '../primitives/create-sheet-keyboard.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { Button, Row } from './ui.solid.ts'

type FolderRoutine = { id: string; folder?: string }

function FolderSheet(props: { id: string; close: () => void }) {
  const routines = useStore.select((s) => s.S.routines)
  const r = createMemo(() => routines().find((x) => x.id === props.id))
  const [name, setName] = createSignal(untrack(() => folderOf(r())))
  let inputEl: HTMLInputElement | undefined
  const onFocus = createSheetKeyboard(() => inputEl)
  const save = (v: string) => {
    const f = cleanFolder(v)
    useStore.getState().update((s) => {
      const x = s.routines.find((y) => y.id === props.id)
      if (!x) return
      if (f) x.folder = f
      else delete x.folder
    })
    props.close()
  }
  const chips = createMemo(() => [...new Set([...foldersOf(routines()), 'Archive'])])
  return (
    <>
      <h3>Folder</h3>
      <p class="small muted" style={{ 'margin-top': 0 }}>
        Group routines by block or by goal. Put old ones in Archive, it stays folded.
      </p>
      <input
        ref={(el) => (inputEl = el)}
        class="input"
        type="text"
        maxlength={FOLDER_MAX}
        value={name()}
        placeholder="Folder name"
        aria-label="Folder name"
        onFocus={onFocus}
        onInput={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save(name())
        }}
      />
      <div class="folder-chips">
        <For each={chips()} keyed={false}>
          {(f) => (
            <button
              type="button"
              class={['chip', { on: cleanFolder(name()).toLowerCase() === f().toLowerCase() }]}
              onClick={() => save(f())}
            >
              {f()}
            </button>
          )}
        </For>
      </div>
      <Button variant="primary" disabled={!cleanFolder(name())} onClick={() => save(name())}>
        Save
      </Button>
      <div style={{ height: '8px' }} />
      <Show when={folderOf(r())}>
        <Button onClick={() => save('')}>No folder</Button>
      </Show>
    </>
  )
}

const routineFolderSheet = (id: string) => openSolidSheet((close) => <FolderSheet id={id} close={close} />)

export function RoutineFolderRow(props: { r: FolderRoutine }) {
  return (
    <Row
      icon="folder"
      iconTint="var(--blue)"
      title="Folder"
      accessory="chevron"
      value={folderOf(props.r) || 'None'}
      onClick={() => routineFolderSheet(props.r.id)}
    />
  )
}
