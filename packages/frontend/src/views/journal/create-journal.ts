/** @jsxImportSource @solidjs/web */
import { createMemo, createSignal, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { fmtDate, uid } from '../../lib/format.ts'
import {
  collectNotes,
  filterNotes,
  normFilter,
  filterIsEmpty,
  kindCounts,
  notedExercises,
  foldersOf,
  withFolder,
  type JournalFilter,
  type NoteKind,
} from '../../lib/journal.ts'
import { menuSheet } from '../../components/sheets/MenuSheet.solid.tsx'
import { datesSheet, folderNameSheet } from './JournalFilterSheets.solid.tsx'
import { exName } from './note-labels.ts'

const ui = () => useUI.getState()
const sameFilter = (a: JournalFilter, b: JournalFilter) =>
  JSON.stringify(normFilter(a)) === JSON.stringify(normFilter(b))
let lastFilter: JournalFilter = {}
let lastFolder: string | null = null
type SavedFolder = ReturnType<typeof foldersOf>[number]

export function createJournal() {
  const notesState = useStore.select(
    (s) => s.S,
    (a, b) =>
      a.workouts === b.workouts &&
      a.measurements === b.measurements &&
      a.dayNotes === b.dayNotes &&
      a.recoverySessions === b.recoverySessions &&
      a.exNotes === b.exNotes &&
      a.routines === b.routines &&
      a.gymNotes === b.gymNotes &&
      a.equipProfiles === b.equipProfiles,
  )
  const folderMap = useStore.select((s) => s.S.journalFolders)
  const update = useStore.getState().update
  const all = createMemo(() => collectNotes(notesState()))
  const folders = createMemo(() => foldersOf({ journalFolders: folderMap() }))
  const [filter, setFilterRaw] = createSignal(lastFilter)
  const [folderId, setFolderIdRaw] = createSignal(
    untrack(() => (folders().some((f) => f.id === lastFolder) ? lastFolder : null)),
  )
  const setFilter = (f: unknown) => {
    lastFilter = normFilter(f)
    setFilterRaw(lastFilter)
  }
  const setFolderId = (id: string | null) => {
    lastFolder = id
    setFolderIdRaw(id)
  }
  const folder = createMemo(() => folders().find((f) => f.id === folderId()) ?? null)
  const names = useStore.select(
    (s) => s.S,
    (a, b) => a.customEx === b.customEx && a.exShownName === b.exShownName && a.exAliases === b.exAliases,
  )
  const exerciseName = (id: string) => {
    names()
    return exName(id)
  }
  const shown = createMemo(() => filterNotes(all(), filter(), exerciseName))
  const counts = createMemo(() => kindCounts(filterNotes(all(), { ...filter(), kinds: undefined }, exerciseName)))
  const kinds = createMemo(() => new Set(filter().kinds || []))
  const toggleKind = (k: NoteKind) => {
    const next = new Set(kinds())
    if (next.has(k)) next.delete(k)
    else next.add(k)
    setFilter({ ...filter(), kinds: [...next] })
  }
  const openFolder = (fo: SavedFolder) => {
    if (folder()?.id === fo.id) {
      folderMenu(fo)
      return
    }
    setFolderId(fo.id)
    setFilter(fo.filter)
  }
  const allNotes = () => {
    setFolderId(null)
    setFilter({})
  }
  const saveFolder = () => {
    const f = filter()
    folderNameSheet({
      title: 'New folder',
      onSave: (name) => {
        const id = uid()
        update((s) => {
          s.journalFolders = withFolder(s.journalFolders, id, { name, filter: f })
        })
        setFolderId(id)
        ui().toast(`Folder “${name}” saved`)
      },
    })
  }
  const folderMenu = (fo: SavedFolder) => {
    const f = filter()
    menuSheet({
      title: fo.name,
      items: [
        !sameFilter(fo.filter, f) && {
          icon: 'check',
          label: 'Save the current filter here',
          onClick: () =>
            update((s) => {
              s.journalFolders = withFolder(s.journalFolders, fo.id, { name: fo.name, filter: f })
            }),
        },
        {
          icon: 'pencil',
          label: 'Rename',
          onClick: () =>
            folderNameSheet({
              title: 'Rename folder',
              initial: fo.name,
              onSave: (name) =>
                update((s) => {
                  s.journalFolders = withFolder(s.journalFolders, fo.id, { name, filter: fo.filter })
                }),
            }),
        },
        {
          icon: 'trash',
          label: 'Delete folder',
          danger: true,
          onClick: () => {
            update((s) => {
              s.journalFolders = withFolder(s.journalFolders, fo.id, null)
            })
            allNotes()
            ui().toast('Folder deleted. The notes stay where they were.')
          },
        },
      ].filter(Boolean),
    })
  }
  const exList = createMemo(() => notedExercises(all()))
  const pickExercise = () => {
    const f = filter()
    menuSheet({
      title: 'Exercise',
      items: [
        {
          icon: 'list',
          label: 'Any exercise',
          on: !f.exId ? true : undefined,
          onClick: () => setFilter({ ...f, exId: undefined }),
        },
        ...exList().map((e) => ({
          icon: 'dumbbell',
          label: exName(e.id),
          sub: e.count === 1 ? `${e.count} note` : `${e.count} notes`,
          on: f.exId === e.id ? true : undefined,
          onClick: () => setFilter({ ...f, exId: e.id }),
        })),
      ],
    })
  }
  const pickDates = () => datesSheet(filter(), setFilter)
  const dateChip = createMemo(() => {
    const { from, to } = filter()
    if (from && to) return `${fmtDate(from)} to ${fmtDate(to)}`
    if (from) return `Since ${fmtDate(from)}`
    if (to) return `Until ${fmtDate(to)}`
    return 'Any day'
  })
  const unsaved = createMemo(() => {
    const current = folder()
    return !filterIsEmpty(filter()) && (!current || !sameFilter(current.filter, filter()))
  })
  return {
    all,
    shown,
    names,
    filter,
    setFilter,
    folder,
    folders,
    allNotes,
    saveFolder,
    openFolder,
    unsaved,
    exList,
    exerciseName,
    pickExercise,
    pickDates,
    dateChip,
    kinds,
    counts,
    toggleKind,
  }
}
