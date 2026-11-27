/** @jsxImportSource @solidjs/web */
// A past workout: what was done, its media and note, Edit and Repeat, and the rest behind
// "Workout options". migration-plan.md, B5; was WorkoutDetailSheet.tsx (split: detail-model.ts,
// DetailEntries, DetailEntryRow, DetailSets, workout-actions.ts, create-detail-note.solid.ts).
import { Show, untrack } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { fmtDate, fmtVol, fmtWeight, durPart } from '../../../lib/format.ts'
import { sessionVolume, NOTE_MAX } from '../../../lib/history.ts'
import { closeThenNav } from '../../../lib/nav.ts'
import { editCompletedSession } from '../../../lib/session-edit.ts'
import type { Workout } from '../../../lib/domain-types.ts'
import { createSheetKeyboard } from '../../../primitives/create-sheet-keyboard.ts'
import { openSolidSheet } from '../../../shell/solid-sheet.ts'
import { ReactIsland } from '../../../solid/ReactIsland.solid.tsx'
import { tappable } from '../../../solid/tappable.ts'
import CircuitResults from '../../CircuitResults.solid.tsx'
import Icon from '../../Icon.solid.tsx'
import { Button } from '../../ui.solid.ts'
import { repeatWorkout } from '../../start/start-flow.ts'
import { WorkoutMediaSection } from '../shared/react-sheet-parts.ts'
import { toast, update } from '../shared/store.ts'
import { createDetailNote } from './create-detail-note.solid.ts'
import DetailEntries from './DetailEntries.solid.tsx'
import { workoutActions } from './workout-actions.ts'

function WorkoutDetail(props: { w: Workout; close: () => void }) {
  const w = untrack(() => props.w)
  const close = () => props.close()
  let noteEl: HTMLTextAreaElement | undefined
  const onNoteFocus = createSheetKeyboard(() => noteEl)
  const running = useStore.select((s) => !!s.S.active)
  const facts = useStore.select((s) =>
    [
      fmtDate(w.d, true),
      ...durPart(Number(w.end) - Number(w.start)),
      fmtVol(sessionVolume(w, s.S), s.S.unit),
      ...(w.bw ? [fmtWeight(w.bw, s.S.unit)] : []),
    ].join(' · '),
  )
  const { note, setNote, saveNote, flushNote } = createDetailNote(w)
  const openOptions = workoutActions({ w, close, note, saveNote, flushNote })
  // The editor starts from the record as it is, so a note typed here goes in first: the same
  // flush the date row does, and the cleanup then has nothing left to write over it.
  const edit = () => {
    flushNote()
    try {
      update((state) => {
        editCompletedSession(state, w)
      })
      closeThenNav(close, '/workout')
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error))
    }
  }
  return (
    <>
      <h3>{w.name}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        {facts()}
      </div>
      {/* Circuits, AMRAPs, EMOMs and intervals: the score and the round times (lib/circuit.ts). */}
      <CircuitResults w={w} />
      <DetailEntries w={w} />
      {/* Progress photos and form-check videos: added and removed right here, on the saved record. */}
      <ReactIsland component={WorkoutMediaSection} props={{ w }} />
      <div class="small muted" style={{ margin: '4px 0 6px' }}>
        Session note
      </div>
      <textarea
        ref={(el) => (noteEl = el)}
        class="input"
        rows={2}
        maxlength={NOTE_MAX}
        value={note()}
        data-tour="wd-note"
        placeholder="How the session went as a whole."
        onFocus={onNoteFocus}
        onInput={(e) => setNote(e.currentTarget.value)}
        onBlur={saveNote}
      />
      <div style={{ height: '14px' }} />
      <Show when={running()}>
        <p class="small muted">Finish the current workout first.</p>
      </Show>
      <Button icon="pencil" data-tour="wd-edit" disabled={running()} onClick={edit}>
        Edit workout
      </Button>
      <div style={{ height: '8px' }} />
      {/* The same exercises again, today, as a new session (#58): the rows read what was logged
        in this workout. The record itself stays as it is. */}
      <Button
        icon="reset"
        disabled={running()}
        onClick={() => {
          flushNote()
          repeatWorkout(w, close)
        }}
      >
        Repeat today
      </Button>
      <div style={{ height: '10px' }} />
      {/* Everything else a past workout can do, once in a while each, behind one row (v1.4.4): it
        used to be eight more buttons down the sheet. */}
      <div class="list menu-list">
        <div class="item menu-item menu-more" data-tour="wd-options" aria-haspopup="dialog" {...tappable(openOptions)}>
          <span class="lrow-i">
            <Icon name="more" />
          </span>
          <div class="grow">
            <div class="tt">Workout options</div>
            <div class="ss">Date, duration, share, export, delete</div>
          </div>
          <Icon name="chevronRight" class="menu-chev" />
        </div>
      </div>
    </>
  )
}

export const workoutDetailSheet = (w: Workout) => openSolidSheet((close) => <WorkoutDetail w={w} close={close} />)
