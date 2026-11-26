/** @jsxImportSource @solidjs/web */
/* ============================ exercise notes ============================
   Two notes, one sheet, because from the user's side it is one question ("what do I want to
   remember about this exercise?") with two different lifetimes:

     · today's note belongs to this session and is stored on the workout entry. It is history:
       what happened, how it felt. The PIN is the user saying "this one is for next time", which
       only they can know at the moment of writing; see pinnedNoteFor.
     · the standing note belongs to the exercise itself and lives in S.exNotes. Seat height, pin
       position, a form cue. True every session, so it is shown every session and never expires.

   A routine's own `note` (a plan's instruction for this exercise) is edited in the config sheet
   and is deliberately not here: it belongs to the plan, not to the day or to the movement.
   migration-plan.md, B4; was ExerciseNoteSheet.tsx. */
import { createEffect, createMemo, createSignal, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { exOr } from '../../lib/exercises.ts'
import { activeGym, gymLabel } from '../../lib/gym-inventory.ts'
import { NOTE_MAX } from '../../lib/history.ts'
import { exerciseNameClass, exerciseNameFor } from '../../lib/exercise-name.ts'
import { gymNoteText, withGymNote } from '../../lib/journal.ts'
import { createSheetKeyboard } from '../../primitives/create-sheet-keyboard.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import { Row } from '../ui/list.solid.tsx'
import Switch from '../ui/Switch.solid.tsx'
import { S, update } from './shared/store.ts'

function ExerciseNote(props: { entryIdx: number; close: () => void }) {
  let noteEl: HTMLTextAreaElement | undefined
  const onNoteFocus = createSheetKeyboard(() => noteEl)
  const entry = useStore.select((s) => s.S.active?.entries?.[props.entryIdx] ?? null)
  const editing = useStore.select((s) => !!s.S.active?.editingWorkoutId)
  // Only true at one gym ("seat 4" on that brand of machine): pinned at the active gym (lib/journal.ts).
  const gym = useStore.select(
    (s) => (s.S.active?.editingWorkoutId ? null : activeGym(s.S)),
    (a, b) => a?.id === b?.id && a?.name === b?.name,
  )
  // An entry of a running session always has its exercise id.
  const eid = createMemo(() => entry()?.id ?? '')
  const ex = createMemo(() => exOr(eid()))
  const start = untrack(() => {
    const e = entry()
    const g = gym()
    return {
      note: e?.note || '',
      pin: !!e?.notePin,
      standing: e ? S().exNotes?.[eid()] || '' : '',
      atGym: g && e ? gymNoteText(S(), g.id, eid()) : '',
    }
  })
  const [note, setNote] = createSignal(start.note)
  const [pin, setPin] = createSignal(start.pin)
  const [standing, setStanding] = createSignal(start.standing)
  const [atGym, setAtGym] = createSignal(start.atGym)

  // The entry went away under the sheet (removed, or the workout ended): nothing left to note.
  createEffect(
    () => !entry(),
    (gone) => {
      if (gone) props.close()
    },
  )

  const save = () => {
    const today = note().trim().slice(0, NOTE_MAX)
    const always = standing().trim().slice(0, NOTE_MAX)
    const id = eid()
    const g = gym()
    const before = g ? gymNoteText(S(), g.id, id) : ''
    update((s) => {
      const e = s.active?.entries?.[props.entryIdx]
      if (e) {
        if (today) {
          e.note = today
          if (pin()) e.notePin = true
          else delete e.notePin
        } else {
          delete e.note
          delete e.notePin
        }
      }
      if (!editing()) {
        s.exNotes = s.exNotes || {}
        if (always) s.exNotes[id] = always
        else delete s.exNotes[id]
      }
      if (g && atGym().trim() !== before) s.gymNotes = withGymNote(s.gymNotes, g.id, id, atGym())
    })
    props.close()
  }

  return (
    <Show when={entry()}>
      <h3 class={exerciseNameClass(ex())}>{exerciseNameFor(ex())}</h3>
      <div class="small muted" style={{ 'margin-bottom': '6px' }}>
        This session
      </div>
      <textarea
        ref={(el) => (noteEl = el)}
        class="input"
        rows={3}
        maxlength={NOTE_MAX}
        value={note()}
        placeholder="How it went, what to change. Saved with today’s workout."
        onFocus={onNoteFocus}
        onInput={(e) => setNote(e.currentTarget.value)}
      />
      <div style={{ height: '10px' }} />
      <div class="sect-b">
        <Row
          icon="pin"
          iconTint="var(--yellow)"
          title="Show this next time"
          subtitle="Brings it up again the next time you train this exercise."
        >
          <Switch checked={pin()} onChange={setPin} disabled={!note().trim()} />
        </Row>
      </div>
      <Show when={!editing()}>
        <div style={{ height: '18px' }} />
        <div class="small muted" style={{ 'margin-bottom': '6px' }}>
          Always for this exercise
        </div>
        <textarea
          class="input"
          rows={2}
          maxlength={NOTE_MAX}
          value={standing()}
          placeholder="Seat height, pin position, a form cue. Shown every session."
          onInput={(e) => setStanding(e.currentTarget.value)}
        />
      </Show>
      <Show when={gym()}>
        {(g) => (
          <>
            <div style={{ height: '18px' }} />
            <div class="small muted" style={{ 'margin-bottom': '6px' }}>
              <Icon name="mapPin" style={{ 'margin-inline-end': '4px', 'vertical-align': '-2px' }} />
              {`Only at ${gymLabel(g())}`}
            </div>
            <textarea
              class="input"
              rows={2}
              maxlength={NOTE_MAX}
              value={atGym()}
              placeholder="The machine here, the rack you like. Shown when you train at this gym."
              onInput={(e) => setAtGym(e.currentTarget.value)}
            />
          </>
        )}
      </Show>
      <div style={{ height: '18px' }} />
      <Button variant="primary" onClick={save}>
        Save
      </Button>
    </Show>
  )
}

export const exerciseNoteSheet = (entryIdx: number) =>
  openSolidSheet((close) => <ExerciseNote entryIdx={entryIdx} close={close} />)
