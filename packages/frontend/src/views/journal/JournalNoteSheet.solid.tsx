/** @jsxImportSource @solidjs/web */
import { createMemo, For, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { nav } from '../../lib/nav.ts'
import { copyText } from '../../lib/clipboard.ts'
import { activeGym, gymLabel, gymsOf } from '../../lib/gym-inventory.ts'
import {
  ANY_EX,
  EXERCISE_KINDS,
  gymNoteText,
  NOTE_KIND_LABEL,
  withGymNote,
  type JournalNote,
} from '../../lib/journal.ts'
import type { EquipProfile } from '../../lib/domain-types.ts'
import Icon from '../../components/Icon.solid.tsx'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { menuSheet } from '../../components/sheets/MenuSheet.solid.tsx'
import { dayNoteSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { exerciseHistorySheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { recoverySheet } from '../../shell/react-parts.ts'
import { workoutDetailSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { tappable } from '../../solid/tappable.ts'
import { styles } from '../Journal.styles.ts'
import { exName, noteHead, noteHeadClass, noteIcon, noteSub } from './note-labels.ts'

const ui = () => useUI.getState()
const store = () => useStore.getState()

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

function NoteView(props: { n: JournalNote; close: () => void }) {
  const n = untrack(() => props.n)
  const workouts = useStore.select((s) => s.S.workouts)
  const gyms = useStore.select((s) => gymsOf(s.S).length)
  const workout = createMemo(() =>
    n.wid ? workouts().find((w) => String(w.id ?? `${w.d}|${String(w.start)}`) === n.wid) : null,
  )
  const go = (fn: () => void) => () => {
    props.close()
    fn()
  }
  const { exId, gymId, d: day } = n
  const actions = createMemo(() => {
    const w = workout()
    return [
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
      n.kind !== 'gym' && gyms() > 0 && { icon: 'mapPin', label: 'Pin at a gym', onClick: go(() => pinAtGym(n)) },
      n.kind === 'gym' &&
        gymId && {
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
    ].filter((action) => !!action && typeof action === 'object')
  })
  return (
    <>
      <div class="jn-view-kind small muted">
        <Icon name={noteIcon(n)} />
        {NOTE_KIND_LABEL[n.kind]}
      </div>
      <h3 class={noteHeadClass(n)} style={{ 'margin-bottom': '2px' }}>
        {noteHead(n)}
      </h3>
      <Show when={noteSub(n)}>
        <div class="muted small" style={{ 'margin-bottom': '12px' }}>
          {noteSub(n)}
        </div>
      </Show>
      <div {...sx('jn-view-text', styles.jnViewText)}>{n.text}</div>
      <div class="list menu-list" style={{ 'margin-top': '16px' }}>
        <For each={actions()} keyed={(a) => a.label}>
          {(a) => (
            <div class="item menu-item" {...tappable(() => a().onClick())}>
              <span class="lrow-i">
                <Icon name={a().icon} />
              </span>
              <div class="grow">
                <div class="tt">{a().label}</div>
              </div>
            </div>
          )}
        </For>
      </div>
    </>
  )
}
export const noteSheet = (n: JournalNote) => openSolidSheet((close) => <NoteView n={n} close={close} />)
