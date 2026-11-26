// What a workout row in a list says, for the React (WorkoutRow.tsx) and Solid (WorkoutRow.solid.tsx)
// rows alike (migration-plan.md, B1).
import { fmtDate, fmtVol, durPart } from '../../lib/format.ts'
import { sessionVolume, setsDone } from '../../lib/history.ts'
import { workoutMediaOf } from '../../lib/media-refs.ts'
import { workoutSetVideos } from '../../lib/set-videos.ts'
import { DAY_NOTE_LABEL, DAY_NOTE_ICON, type dayNoteOf } from '../../lib/day-notes.ts'
import type { Workout } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'

/** The number of photos and videos a workout shows, its sets' form videos included, for the
 *  history row's small badge. */
export const workoutMediaCount = (w: Workout) => workoutMediaOf(w).length + workoutSetVideos(w).length

/** The badge's name: "1 photo or video", "3 photos or videos". */
export const mediaCountLabel = (n: number) => (n === 1 ? `${n} photo or video` : `${n} photos or videos`)

/** The line under the name: date · duration · sets · volume. */
export function workoutRowLine(w: Workout, st: ProfileState): string {
  const n = setsDone(w)
  return [
    fmtDate(w.d, true),
    ...durPart(Number(w.end) - Number(w.start)),
    n === 1 ? `${n} set` : `${n} sets`,
    fmtVol(sessionVolume(w, st), st.unit),
  ].join(' · ')
}

export type DayNote = NonNullable<ReturnType<typeof dayNoteOf>>
/** A noted day off: its icon, title and line. */
export const dayNoteRowText = (iso: string, note: DayNote) => ({
  icon: note.tag ? DAY_NOTE_ICON[note.tag] : 'note',
  title: note.tag ? DAY_NOTE_LABEL[note.tag] : 'Day note',
  line: [fmtDate(iso, true), note.text].filter(Boolean).join(' · '),
})
