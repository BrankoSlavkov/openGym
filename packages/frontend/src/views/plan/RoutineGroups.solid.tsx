/** @jsxImportSource @solidjs/web */
// Plan's routines outside Edit (migration-plan.md, C7a). Starred routines first, under Favourites
// (#327, lib/routine-favs.ts): out of their folder while starred, so each routine shows once. Then
// the loose ones, then each folder, whose header folds its routines away (lib/routine-folders.ts);
// where a folder was left is remembered on this device.
import { createMemo, createSignal, For, Match, Show, Switch as Choice } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { groupRoutines, folderOpen, setFolderOpen } from '../../lib/routine-folders.ts'
import { isFavRoutine } from '../../lib/routine-favs.ts'
import Icon from '../../components/Icon.solid.tsx'
import type { Routine } from '../../lib/domain-types.ts'
import RoutineRow from './RoutineRow.solid.tsx'

type Group = { folder: string; fav: boolean; routines: Routine[] }

// The flash a row lands with when a swipe brought it (a duplicate): one per new value.
let flashSeq = 0

export default function RoutineGroups() {
  const routines = useStore.select((s) => s.S.routines)
  // Which folders are open on this device, keyed by lower-case name.
  const [openFolders, setOpenFolders] = createSignal<Record<string, boolean>>({})
  const toggleFolder = (f: string, open: boolean) => {
    setFolderOpen(f, open)
    setOpenFolders((o) => ({ ...o, [f.toLowerCase()]: open }))
  }
  const [flash, setFlash] = createSignal<{ id: string; n: number } | null>(null)
  const flashOf = (id: string) => {
    const f = flash()
    return f?.id === id ? f.n : 0
  }
  const groups = createMemo((): Group[] => {
    const all = routines()
    return [
      ...(all.some(isFavRoutine) ? [{ folder: '', fav: true, routines: all.filter(isFavRoutine) }] : []),
      ...groupRoutines(all.filter((r) => !isFavRoutine(r))).map((g) => ({ ...g, fav: false })),
    ].filter((g) => g.routines.length > 0)
  })
  const isOpen = (g: Group) => !g.folder || (openFolders()[g.folder.toLowerCase()] ?? folderOpen(g.folder))

  return (
    <For each={groups()} keyed={(g) => (g.fav ? '*' : 'f' + g.folder)}>
      {(g) => {
        const list = () => (
          <Show when={isOpen(g())}>
            <div
              class="list routine-list plan-routines"
              data-folder={g().folder || undefined}
              data-favs={g().fav || undefined}
            >
              <For each={g().routines} keyed={(r) => r.id}>
                {(r) => (
                  <RoutineRow r={r()} flash={flashOf(r().id)} onCopied={(id) => setFlash({ id, n: ++flashSeq })} />
                )}
              </For>
            </div>
          </Show>
        )
        return (
          <Choice fallback={list()}>
            <Match when={g().fav}>
              <div class="plan-folder-sect plan-favs">
                <h4 class="sec plan-favs-h">
                  <Icon name="starFill" class="fav-star" />
                  Favourites
                </h4>
                {list()}
              </div>
            </Match>
            <Match when={g().folder}>
              <div class="plan-folder-sect">
                <button
                  type="button"
                  class="plan-folder"
                  aria-expanded={isOpen(g()) ? 'true' : 'false'}
                  onClick={() => toggleFolder(g().folder, !isOpen(g()))}
                >
                  <Icon name="folder" />
                  <span class="grow">{g().folder}</span>
                  <span class="n">{g().routines.length}</span>
                  <Icon name="chevronRight" class="chev" />
                </button>
                {list()}
              </div>
            </Match>
          </Choice>
        )
      }}
    </For>
  )
}
