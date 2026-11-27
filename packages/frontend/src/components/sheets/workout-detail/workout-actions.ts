// The once-in-a-while things a past workout can do, behind its "Workout options" row: when it
// happened, keeping it as a routine, getting it out of the app (on paper: the browser's print
// dialog; a .fit file to export to Garmin Connect), and Delete on its own at the end.
// migration-plan.md, B5; was inside WorkoutDetailSheet.tsx. Inside the Solid sheets' chunk.
import { useStore } from '../../../store/useStore.ts'
import { countsWarmups } from '../../../lib/history.ts'
import { nav } from '../../../lib/nav.ts'
import { printWorkout } from '../../../lib/report-print.ts'
import { speedUnitOf } from '../../../lib/speed.ts'
import { saveSessionAsRoutine, routineFromSession } from '../../../lib/session-routines.ts'
import { workoutFit, fitFileName } from '../../../lib/fit-export.ts'
import { sameWorkout } from '../../../lib/workout-date.ts'
import { workoutText } from '../../../lib/workout-text.ts'
import { copyText } from '../../../lib/clipboard.ts'
import { isOn } from '../../../lib/modules.ts'
import type { Routine, Workout } from '../../../lib/domain-types.ts'
import { confirmSheet } from '../ConfirmSheet.solid.tsx'
import { menuSheet } from '../MenuSheet.solid.tsx'
import { mediaGoesToo } from '../shared/media-goes-too.ts'
import { shareWorkoutSheet } from '../shared/react-sheet-parts.ts'
import { shareRoutineSheet } from '../../routine-share/ShareRoutineSheet.solid.tsx'
import { S, toast, update, updateGet } from '../shared/store.ts'
import { workoutDateSheet } from '../workout-edit/WorkoutDateSheet.solid.tsx'
import { workoutDurationSheet } from '../workout-edit/WorkoutDurationSheet.solid.tsx'
import { entryName } from './detail-model.ts'

export interface DetailContext {
  w: Workout
  close: () => void
  /** The note as it stands in the box, which may not be saved yet. */
  note: () => string
  saveNote: () => void
  flushNote: () => void
}

// The .fit file goes out the way a backup does: a download.
function saveFitFile(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
  toast('Saved. Garmin Connect can take it from here.')
}

export function workoutActions(ctx: DetailContext) {
  const { w, close } = ctx
  const saved = () => S().workouts.find((x) => sameWorkout(x, w)) || w
  // Copied with the note as it stands in the box, which may not be saved yet.
  const copyAsText = async () => {
    const st = S()
    const rec = { ...saved(), note: ctx.note().trim() }
    toast(
      (await copyText(
        workoutText(rec, {
          unit: st.unit,
          nameOf: entryName,
          speedUnit: speedUnitOf(st),
          warmups: countsWarmups(st),
          state: st,
        }),
      ))
        ? 'Copied'
        : 'Could not copy',
    )
  }
  // A Garmin .fit activity (#447) of the saved record, for Garmin Connect's Import Data.
  const exportFit = () => {
    const rec = saved()
    let bytes: ReturnType<typeof workoutFit>
    try {
      bytes = workoutFit(rec, { unit: S().unit, version: __APP_VERSION__ })
    } catch {
      toast('Could not create the file')
      return
    }
    saveFitFile(new Blob([bytes], { type: 'application/vnd.ant.fit' }), fitFileName(rec))
  }
  const saveAsPdf = () => {
    ctx.saveNote()
    const rec = { ...saved(), note: ctx.note().trim() }
    void printWorkout(S(), rec, { owner: useStore.getState().user?.name || '' })
  }
  const shareAsImage = () => shareWorkoutSheet(saved())
  const saveAsRoutine = () =>
    confirmSheet({
      title: 'Save as routine?',
      message: 'Create an independent routine from these exercise targets. Your workout history is kept.',
      confirmText: 'Save',
      onConfirm: () => {
        let id: ReturnType<typeof saveSessionAsRoutine> | undefined
        try {
          id = updateGet((s) => saveSessionAsRoutine(s, w, w.name))
        } catch (e) {
          toast(e instanceof Error ? e.message : String(e))
          return
        }
        close()
        nav('/plan/r/' + id)
      },
    })
  // "Do the workout I just did": the session as a routine (the one Save as routine makes, never
  // saved here) behind a link (components/routine-share/).
  const shareWithFriend = () => {
    let routine: Routine
    try {
      routine = routineFromSession(w, w.name, S().routines)
    } catch {
      toast('Nothing to share in this one.')
      return
    }
    shareRoutineSheet(routine)
  }
  // Matched the way the edits above are, not by id: a workout from before ids has none, and
  // filtering on `x.id !== undefined` took every other one of them with it.
  const deleteWorkout = () =>
    confirmSheet({
      title: 'Delete workout?',
      message:
        'This removes it from your history for good.' + mediaGoesToo(S().workouts.find((x) => sameWorkout(x, w))),
      confirmText: 'Delete',
      danger: true,
      onConfirm: () => {
        update((s) => {
          s.workouts = s.workouts.filter((x) => !sameWorkout(x, w))
        })
        close()
        toast('Workout deleted')
      },
    })
  return () => {
    ctx.flushNote()
    menuSheet({
      title: w.name,
      sections: [
        {
          items: [
            { icon: 'calendar', label: 'Change date & time', onClick: () => workoutDateSheet(w, close) },
            { icon: 'stopwatch', label: 'Change duration', onClick: () => workoutDurationSheet(w, close) },
            { icon: 'plus', label: 'Save as routine', onClick: saveAsRoutine },
          ],
        },
        {
          title: 'Share',
          items: [
            {
              icon: 'person',
              label: 'Share with a friend',
              sub: 'As a routine they can do too',
              onClick: shareWithFriend,
            },
            // The share card is part of Motivation (Settings → Modules).
            isOn(S(), 'motivation') && { icon: 'share', label: 'Share as image', onClick: shareAsImage },
            { icon: 'copy', label: 'Copy as text', onClick: () => void copyAsText() },
            { icon: 'note', label: 'Save as PDF', onClick: saveAsPdf },
            { icon: 'download', label: 'Export as .fit file', onClick: exportFit },
          ],
        },
        { items: [{ icon: 'trash', label: 'Delete workout', danger: true, onClick: deleteWorkout }] },
      ],
    })
  }
}
