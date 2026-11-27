// The session note of a past workout, editable in its detail sheet (migration-plan.md, B5; was
// inside WorkoutDetailSheet.tsx). What you want to record about a session is often clearer once you
// have looked at what you actually did. A note written here is an edit of the saved workout,
// stamped for the sync to keep it over an older copy of the same workout (stampWorkout), and only
// when it changed, since a stamp outranks what another device wrote since.
import { createSignal, onCleanup } from 'solid-js'
import { NOTE_MAX } from '../../../lib/history.ts'
import { sameWorkout } from '../../../lib/workout-date.ts'
import { stampWorkout } from '../../../lib/sync-merge.ts'
import type { Workout } from '../../../lib/domain-types.ts'
import { update } from '../shared/store.ts'

export function createDetailNote(w: Workout) {
  const [note, setNote] = createSignal(w.note || '')
  let initial = w.note || ''
  const clean = () => note().trim().slice(0, NOTE_MAX)
  const saveNote = () => {
    const text = clean()
    update((s) => {
      const rec = s.workouts.find((x) => sameWorkout(x, w))
      if (!rec) return
      if (text === (rec.note || '')) return
      if (text) rec.note = text
      else delete rec.note
      stampWorkout(rec)
    })
  }
  // onBlur alone loses the note: Escape, the Android back gesture and swipe-to-dismiss all close
  // the sheet without ever moving focus out of the textarea. Flushed when the sheet goes, too.
  onCleanup(() => {
    const text = clean()
    if (text === initial) return
    update((s) => {
      const rec = s.workouts.find((x) => sameWorkout(x, w))
      if (!rec || text === (rec.note || '')) return // deleted from this very sheet, or already saved
      if (text) rec.note = text
      else delete rec.note
      stampWorkout(rec)
    })
  })
  // The note lives in a textarea that only writes on blur, and moving the workout re-keys a legacy
  // record: so whatever leaves this sheet flushes it first and stops the cleanup writing it twice.
  const flushNote = () => {
    saveNote()
    initial = clean()
  }
  return { note, setNote, saveNote, flushNote }
}
