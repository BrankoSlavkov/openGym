import * as stylex from '@stylexjs/stylex'
import { styles } from './Journal.styles.ts'
import { useMemo, useRef, useState } from 'react'
import { useNavigate } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { exerciseNameFor, exerciseNameClass } from '../lib/exercise-name.ts'
import { exOr } from '../lib/exercises.ts'
import { fmtDate, todayISO, isoOf, uid } from '../lib/format.ts'
import { tappable, useSheetKeyboard } from '../lib/use-sheet-keyboard.ts'
import {
  collectNotes,
  filterNotes,
  normFilter,
  filterIsEmpty,
  kindCounts,
  notedExercises,
  foldersOf,
  withFolder,
  withGymNote,
  gymNoteText,
  NOTE_KINDS,
  NOTE_KIND_LABEL,
  NOTE_KIND_ICON,
  EXERCISE_KINDS,
  ANY_EX,
  FOLDERS_MAX,
  type JournalFilter,
  type JournalNote,
  type NoteKind,
} from '../lib/journal.ts'
import type { EquipProfile } from '../lib/domain-types.ts'
import { gymsOf, gymLabel, activeGym } from '../lib/gym-inventory.ts'
import { RECOVERY_ICON } from '../lib/recovery-sessions.ts'
import { DAY_NOTE_ICON } from '../lib/day-notes.ts'
import { copyText } from '../lib/clipboard.ts'
import Icon from '../components/Icon.tsx'
import EmptyState from '../components/EmptyState.tsx'
import DateField from '../components/DateField.tsx'
import { Button, SearchField, TextField } from '../components/ui.tsx'
import { recoverySheet } from '../components/RecoverySheet.tsx'
import { menuSheet, confirmSheet, workoutDetailSheet, exerciseHistorySheet, dayNoteSheet } from '../sheets.tsx'

// The journal (Stats → More → Journal; lib/journal.js reads the notes): one feed of everything you
// ever wrote down, newest first, with the always-on notes, the routine tips and the gym pins after
// the dated ones. Narrow it by kind, by exercise, by dates or by words; keep a narrowing you use as
// a folder (a saved filter, so a note is never in one place only). Tap a note to read it whole,
// jump to its workout or exercise, or pin it at a gym.

const ui = () => useUI.getState()
const store = () => useStore.getState()
const exName = (id: string) => exerciseNameFor(exOr(id))
const monthLabel = (ym: string) => new Date(ym + '-15T12:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
const noteIcon = (n: JournalNote) =>
  n.kind === 'recovery'
    ? (n.recKind ? RECOVERY_ICON[n.recKind] : null) || 'sparkles'
    : n.kind === 'day' && n.tag
      ? DAY_NOTE_ICON[n.tag]
      : NOTE_KIND_ICON[n.kind]
// The note's heading: its exercise, its workout, its quick pick or its kind.
function noteHead(n: JournalNote) {
  if (n.exId) return exName(n.exId)
  if (n.kind === 'workout') return n.title || 'Workout'
  if (n.kind === 'body') return 'Check-in'
  if (n.kind === 'gym') return n.title || 'My gym'
  return n.title ? n.title : NOTE_KIND_LABEL[n.kind]
}
// What sits under it: where and when.
function noteSub(n: JournalNote) {
  const bits = []
  if (n.d) bits.push(fmtDate(n.d, true))
  if (n.kind === 'set') bits.push(`Set ${n.setNo}`)
  if (n.kind === 'exercise' || n.kind === 'set') bits.push(n.title)
  if (n.kind === 'standing') bits.push('Every session')
  if (n.kind === 'tip') bits.push(`In ${n.title}`)
  if (n.kind === 'gym') bits.push(n.exId ? `At ${n.title || 'My gym'}` : 'Every workout here')
  if (n.pinned) bits.push('Shown next time')
  return bits.filter(Boolean).join(' · ')
}

/* ---------------- one note, whole ---------------- */

function pinAtGym(n: JournalNote) {
  const S = store().S
  const gyms = gymsOf(S)
  const exId = EXERCISE_KINDS.has(n.kind) && n.exId ? n.exId : ANY_EX
  const pin = (g: EquipProfile) => {
    const had = gymNoteText(S, g.id, exId)
    const write = () => {
      store().update((s) => {
        s.gymNotes = withGymNote(s.gymNotes, g.id, exId, n.text)
      })
      ui().toast(`Pinned at ${gymLabel(g)}. It shows when you train there.`)
    }
    if (had && had !== n.text)
      confirmSheet({
        title: `Replace the pin at ${gymLabel(g)}?`,
        message: had,
        confirmText: 'Replace',
        onConfirm: write,
      })
    else write()
  }
  const [only] = gyms
  if (gyms.length === 1 && only) {
    pin(only)
    return
  }
  menuSheet({
    title: 'Pin at a gym',
    subtitle:
      exId === ANY_EX ? 'Shows at the top of every workout there.' : `Shows on ${exName(exId)} when you train there.`,
    items: gyms.map((g) => ({
      icon: 'mapPin',
      label: gymLabel(g),
      sub: gymNoteText(S, g.id, exId) || undefined,
      on: activeGym(S)?.id === g.id ? true : undefined,
      onClick: () => pin(g),
    })),
  })
}

function NoteView({ n, close }: { n: JournalNote; close: () => void }) {
  const S = useStore((s) => s.S)
  const nav = useNavigate()
  const w = n.wid
    ? (S.workouts || []).find(
        (x) => String((x.id != null ? x.id : `${x.d}|${String(x.start as number)}`) as string) === n.wid,
      )
    : null
  const gyms = gymsOf(S)
  const go = (fn: () => void) => () => {
    close()
    fn()
  }
  const { exId, gymId, d: day } = n
  const actions = [
    w && { icon: 'history', label: 'Open the workout', onClick: go(() => workoutDetailSheet(w)) },
    exId && { icon: 'chartLine', label: 'Exercise history', onClick: go(() => exerciseHistorySheet(exId)) },
    n.kind === 'body' && { icon: 'ruler', label: 'Open measurements', onClick: go(() => nav('/measurements')) },
    n.kind === 'recovery' && { icon: 'pencil', label: 'Edit', onClick: go(() => recoverySheet({ id: n.rid })) },
    n.kind === 'day' && day && { icon: 'pencil', label: 'Edit', onClick: go(() => dayNoteSheet(day)) },
    n.kind === 'tip' && {
      icon: 'list',
      label: 'Open the routine',
      onClick: go(() => nav('/plan/r/' + n.routineId)),
    },
    n.kind !== 'gym' && gyms.length > 0 && { icon: 'mapPin', label: 'Pin at a gym', onClick: go(() => pinAtGym(n)) },
    n.kind === 'gym' && gymId && {
      icon: 'xmark',
      label: 'Unpin',
      onClick: go(() => {
        store().update((s) => {
          s.gymNotes = withGymNote(s.gymNotes, gymId, exId || ANY_EX, '')
        })
        ui().toast('Unpinned')
      }),
    },
    {
      icon: 'copy',
      label: 'Copy text',
      onClick: () =>
        copyText(n.text)
          .then(() => ui().toast('Copied'))
          .catch(() => {}),
    },
  ].filter(action => !!action && typeof action === 'object')
  return (
    <>
      <div className="jn-view-kind small muted">
        <Icon name={noteIcon(n)} />
        {NOTE_KIND_LABEL[n.kind]}
      </div>
      <h3 className={n.exId ? exerciseNameClass(exOr(n.exId)) : undefined} style={{ marginBottom: 2 }}>
        {noteHead(n)}
      </h3>
      {noteSub(n) && (
        <div className="muted small" style={{ marginBottom: 12 }}>
          {noteSub(n)}
        </div>
      )}
      <div className={'jn-view-text ' + stylex.props(styles.jnViewText).className}>{n.text}</div>
      <div className="list menu-list" style={{ marginTop: 16 }}>
        {actions.map((a, i) => (
          <div key={i} className="item menu-item" {...tappable(a.onClick)}>
            <span className="lrow-i">
              <Icon name={a.icon} />
            </span>
            <div className="grow">
              <div className="tt">{a.label}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
const noteSheet = (n: JournalNote) => ui().openSheet((close) => <NoteView n={n} close={close} />)

/* ---------------- filter sheets ---------------- */

function DatesSheet({ filter, onChange, close }: { filter: JournalFilter; onChange: (filter: JournalFilter) => void; close: () => void }) {
  const [from, setFrom] = useState(filter.from || '')
  const [to, setTo] = useState(filter.to || '')
  const today = todayISO()
  const back = (days: number) => {
    const d = new Date()
    d.setDate(d.getDate() - days)
    return isoOf(d)
  }
  const pick = (f: string | null, tt: string | null) => {
    onChange({ ...filter, from: f || undefined, to: tt || undefined })
    close()
  }
  const presets = [
    { label: 'Last 30 days', f: back(30) },
    { label: 'Last 3 months', f: back(91) },
    { label: 'This year', f: today.slice(0, 4) + '-01-01' },
  ]
  return (
    <>
      <h3>Dates</h3>
      <div className="chips" style={{ flexWrap: 'wrap', margin: '0 0 14px' }}>
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            className={'chip nocap' + (filter.from === p.f && !filter.to ? ' on' : '')}
            onClick={() => pick(p.f, null)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <label className="measure-date">
        <span>From</span>
        <DateField value={from} max={to || today} onChange={setFrom} label="From" />
      </label>
      <label className="measure-date">
        <span>To</span>
        <DateField value={to} max={today} onChange={setTo} label="To" />
      </label>
      <div style={{ height: 8 }} />
      <Button variant="primary" onClick={() => pick(from, to)}>
        Show these days
      </Button>
      {(filter.from || filter.to) && (
        <>
          <div style={{ height: 8 }} />
          <Button variant="ghost" onClick={() => pick(null, null)}>
            Any day
          </Button>
        </>
      )}
    </>
  )
}

interface FolderNameProps {
  initial?: string
  title: string
  onSave: (name: string) => void
  close: () => void
}
function FolderName({ initial = '', title, onSave, close }: FolderNameProps) {
  const [name, setName] = useState(initial)
  const ref = useRef<HTMLInputElement>(null)
  const onFocus = useSheetKeyboard(ref)
  const ok = name.trim().length > 0
  const save = () => {
    if (ok) {
      onSave(name.trim().slice(0, 40))
      close()
    }
  }
  return (
    <>
      <h3>{title}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        A folder is a saved filter: a note that matches turns up in it, nothing gets moved.
      </div>
      <TextField
        ref={ref}
        value={name}
        maxLength={40}
        placeholder="Like “Shoulder niggles”"
        autoFocus
        onFocus={onFocus}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save()
        }}
      />
      <div style={{ height: 14 }} />
      <Button variant="primary" disabled={!ok} onClick={save}>
        Save
      </Button>
    </>
  )
}
const folderNameSheet = (opts: Omit<FolderNameProps, 'close'>) => ui().openSheet((close) => <FolderName {...opts} close={close} />)

/* ---------------- the page ---------------- */

const sameFilter = (a: JournalFilter, b: JournalFilter) => JSON.stringify(normFilter(a)) === JSON.stringify(normFilter(b))
let lastFilter: JournalFilter = {}
let lastFolder: string | null = null
type SavedFolder = ReturnType<typeof foldersOf>[number]

export default function Journal() {
  const nav = useNavigate()
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const all = useMemo(
    () => collectNotes(S),
    [S.workouts, S.measurements, S.dayNotes, S.recoverySessions, S.exNotes, S.routines, S.gymNotes, S.equipProfiles],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  const folders = foldersOf(S)
  const [filter, setFilterRaw] = useState(lastFilter)
  const [folderId, setFolderIdRaw] = useState(() => (folders.some((f) => f.id === lastFolder) ? lastFolder : null))
  const setFilter = (f: unknown) => {
    lastFilter = normFilter(f)
    setFilterRaw(lastFilter)
  }
  const setFolderId = (id: string | null) => {
    lastFolder = id
    setFolderIdRaw(id)
  }
  const folder = folders.find((f) => f.id === folderId) || null
  const f = normFilter(filter)
  const shown = filterNotes(all, f, exName)
  const counts = kindCounts(filterNotes(all, { ...f, kinds: undefined }, exName))
  const kinds = new Set(f.kinds || [])
  const toggleKind = (k: NoteKind) => {
    const next = new Set(kinds)
    if (next.has(k)) next.delete(k)
    else next.add(k)
    setFilter({ ...f, kinds: [...next] })
  }
  const openFolder = (fo: SavedFolder) => {
    if (folder?.id === fo.id) {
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
  const saveFolder = () =>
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
  const folderMenu = (fo: SavedFolder) =>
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
  const exList = notedExercises(all)
  const pickExercise = () =>
    menuSheet({
      title: 'Exercise',
      items: [
        {
          icon: 'list',
          label: 'Any exercise',
          on: !f.exId ? true : undefined,
          onClick: () => setFilter({ ...f, exId: undefined }),
        },
        ...exList.map((e) => ({
          icon: 'dumbbell',
          label: exName(e.id),
          sub: e.count === 1 ? `${e.count} note` : `${e.count} notes`,
          on: f.exId === e.id ? true : undefined,
          onClick: () => setFilter({ ...f, exId: e.id }),
        })),
      ],
    })
  const pickDates = () => ui().openSheet((close) => <DatesSheet filter={f} onChange={setFilter} close={close} />)
  const dateChip =
    f.from || f.to
      ? f.from && f.to
        ? `${fmtDate(f.from)} to ${fmtDate(f.to)}`
        : f.from
          ? `Since ${fmtDate(f.from)}`
          : `Until ${fmtDate(f.to)}`
      : 'Any day'
  const unsaved = !filterIsEmpty(f) && (!folder || !sameFilter(folder.filter, f))

  // Dated notes by month, then the ones that are true every time.
  const groups: { key: string; items: JournalNote[] }[] = []
  for (const n of shown) {
    const key = n.d ? n.d.slice(0, 7) : 'always'
    let g = groups.at(-1)
    if (!g || g.key !== key) {
      g = { key, items: [] }
      groups.push(g)
    }
    g.items.push(n)
  }

  return (
    <div className="narrow journal">
      <div className="hdr">
        <button className="iconbtn" data-back="/stats" onClick={() => nav('/stats')} aria-label="Stats">
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, marginInlineStart: 12 }}>
          <h1>Journal</h1>
          <div className="sub">{all.length === 1 ? `${all.length} note` : `${all.length} notes`}</div>
        </div>
      </div>

      <SearchField
        value={f.q || ''}
        placeholder="Search your notes"
        aria-label="Search your notes"
        onChange={(e) => setFilter({ ...f, q: e.target.value })}
        onClear={() => setFilter({ ...f, q: '' })}
      />

      {(folders.length > 0 || unsaved) && (
        <div className="chips jn-folders" role="toolbar" aria-label="Folders">
          <button
            type="button"
            className={'chip nocap ichip' + (!folder && filterIsEmpty(f) ? ' on' : '')}
            onClick={allNotes}
          >
            <Icon name="note" />
            All notes
          </button>
          {folders.map((fo) => (
            <button
              key={fo.id}
              type="button"
              className={'chip nocap ichip' + (folder?.id === fo.id ? ' on' : '')}
              aria-pressed={folder?.id === fo.id}
              onClick={() => openFolder(fo)}
            >
              <Icon name="folder" />
              {fo.name}
              {folder?.id === fo.id && <Icon name="chevronDown" />}
            </button>
          ))}
          {unsaved && folders.length < FOLDERS_MAX && (
            <button type="button" className="chip nocap ichip jn-save" onClick={saveFolder}>
              <Icon name="plus" />
              Save as folder
            </button>
          )}
        </div>
      )}

      <div className="chips jn-filters" role="toolbar" aria-label="Filter">
        <button
          type="button"
          className={'chip nocap ichip' + (f.exId ? ' on' : '')}
          onClick={pickExercise}
          disabled={!exList.length}
        >
          <Icon name="dumbbell" />
          {f.exId ? exName(f.exId) : 'Any exercise'}
          <Icon name="chevronDown" />
        </button>
        <button type="button" className={'chip nocap ichip' + (f.from || f.to ? ' on' : '')} onClick={pickDates}>
          <Icon name="calendar" />
          {dateChip}
          <Icon name="chevronDown" />
        </button>
        <button
          type="button"
          className={'chip nocap ichip' + (f.media ? ' on' : '')}
          aria-pressed={!!f.media}
          onClick={() => setFilter({ ...f, media: !f.media })}
        >
          <Icon name="image" />
          With photos
        </button>
      </div>
      <div className="chips jn-kinds" role="group" aria-label="Kind">
        {NOTE_KINDS.filter((k) => counts[k] || kinds.has(k)).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kinds.has(k)}
            className={'chip nocap ichip' + (kinds.has(k) ? ' on' : '')}
            onClick={() => toggleKind(k)}
          >
            <Icon name={NOTE_KIND_ICON[k]} />
            {NOTE_KIND_LABEL[k]}
            <span className="dim">{counts[k] || 0}</span>
          </button>
        ))}
      </div>

      {!all.length ? (
        <EmptyState
          icon="note"
          text="Nothing written down yet. A note on a set, a workout or a check-in lands here, all in one place."
        />
      ) : !shown.length ? (
        <div className="empty small jn-none">
          No note matches. Loosen a filter or two.
          <div style={{ height: 10 }} />
          <Button size="sm" variant="tinted" onClick={allNotes}>
            Show all notes
          </Button>
        </div>
      ) : (
        groups.map((g) => (
          <section
            key={g.key}
            className="jn-group"
            aria-label={g.key === 'always' ? 'Kept on the exercise' : monthLabel(g.key)}
          >
            <h4 className="sec">{g.key === 'always' ? 'Kept on the exercise' : monthLabel(g.key)}</h4>
            <div className="list">
              {g.items.map((n) => (
                <div key={n.key} className={'item jn-row jn-' + n.kind} {...tappable(() => noteSheet(n))}>
                  <span className="lrow-i jn-i" aria-hidden="true">
                    <Icon name={noteIcon(n)} />
                  </span>
                  <div className="grow">
                    <div className="tt">
                      <span className={n.exId ? exerciseNameClass(exOr(n.exId)) : undefined}>{noteHead(n)}</span>
                    </div>
                    <div className={'jn-text ' + stylex.props(styles.jnText).className}>{n.text}</div>
                    {noteSub(n) && <div className="ss">{noteSub(n)}</div>}
                  </div>
                  {n.media && (
                    <Icon
                      name="image"
                      className={'jn-media ' + stylex.props(styles.jnMedia).className}
                      aria-label="With photos"
                    />
                  )}
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  )
}
