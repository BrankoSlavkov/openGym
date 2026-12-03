import type { ActiveSession, EquipProfile } from '../../lib/domain-types.ts'
import type { nav as appNav } from '../../lib/nav.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { workoutSettingsSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { fmtRest } from '../../lib/duration.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { menuSheet } from '../../components/sheets/MenuSheet.solid.tsx'
import { sessionNoteSheet, renameWorkoutSheet, addRoutineToSessionSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { sessionNoProg } from '../../lib/session-noprog.ts'
import { isPaused, canPause, pauseWorkout, resumeWorkout } from '../../lib/workout-pause.ts'
import { sessionGymView, gymsOf, activeGym, gymLabel, switchGym, reRoundOpenSets } from '../../lib/gym-inventory.ts'
import { gymNoteFor } from '../../lib/journal.ts'
import type { Update, ProfileState } from './store-types.ts'

// The header's ⋯ and what it opens (ActiveWorkout.solid.tsx): settings, pause, gym, layout, discard.
export function workoutMenu({
  A,
  S,
  update,
  nav,
  stopRest,
  stopWork,
  editing,
  paused,
  workoutView,
  LAYOUT_LABEL,
  markAllDone,
  addExercise,
  openLayoutMenu,
  noProgSwitchable,
  toggleSessionNoProg,
}: {
  A: ActiveSession
  S: ProfileState
  update: Update
  nav: typeof appNav
  stopRest: () => void
  stopWork: () => void
  editing: boolean
  paused: boolean
  workoutView: string
  LAYOUT_LABEL: Record<string, string>
  markAllDone: () => void
  addExercise: () => void
  openLayoutMenu: () => void
  noProgSwitchable: boolean
  toggleSessionNoProg: () => void
}) {
  // Ending the session without saving it, from the Finish sheet only. It used to end the header ⋯
  // as a red trash too, right where the exercise ⋯ keeps Remove exercise, and after a hard session
  // the two got mixed up (#751).
  const discardNow = () => {
    update((s) => {
      s.active = null
    })
    stopRest()
    stopWork()
    nav('/home')
  }
  const discardWorkout = () =>
    confirmSheet({
      title: 'Discard workout?',
      message: 'The sets you logged in this session will be lost.',
      confirmText: 'Discard',
      danger: true,
      onConfirm: discardNow,
    })
  // Which gym this session is at (#808): small in the header, one tap to switch, only with two gyms
  // or more. A saved workout being edited shows where it was done and does not switch. Switching
  // mid-session asks first, then moves the sets not done yet onto that gym's plates and dumbbells.
  const gyms = gymsOf(S)
  const gymNow = activeGym(S)
  const gymSwitchable = !editing && !A.backfill && gyms.length > 1
  const sessionPin = gymNoteFor(sessionGymView(S))
  const gymShown = editing ? A.gym?.name || null : gymSwitchable && gymNow ? gymLabel(gymNow) : null
  const askSwitchGym = (g: EquipProfile | null | undefined) => {
    if (!g || g.id === gymNow?.id) return
    confirmSheet({
      title: `Switch to ${gymLabel(g)}?`,
      message: 'Sets you haven’t done yet move onto the plates, dumbbells and stacks there.',
      confirmText: 'Switch',
      onConfirm: () => {
        update((s) => {
          if (switchGym(s, g.id)) reRoundOpenSets(s)
        })
        useUI.getState().toast(`Using ${gymLabel(g)} equipment`)
      },
    })
  }
  const openGymMenu = () =>
    menuSheet({
      title: 'Gym',
      items: gyms.map((g) => ({
        icon: 'house',
        label: gymLabel(g),
        on: g.id === gymNow?.id,
        onClick: () => askSwitchGym(g),
      })),
    })
  // The header ⋯, in groups: the settings you change at the gym first (their own sheet, the same
  // values as Settings), then what you do to this workout most: add an exercise, write the
  // session note, switch the layout. Adding a whole routine, renaming and keeping the session out
  // of progression are once-in-a-while and fold under More (v1.4.4). Nothing in it throws the
  // session away: that is the Finish sheet's (#751).
  // Layout here stays this session's own (s.active.workoutView); the settings sheet's Layout is
  // the saved one.
  // Pause (#976, lib/workout-pause.js): the workout clock stops, and so do the rest, a hold and its
  // count-in with their alerts. Resume picks them all up where they stood.
  const togglePause = () => {
    const ui = useUI.getState()
    if (isPaused(useStore.getState().S.active)) {
      update((s) => {
        if (s.active) resumeWorkout(s.active)
      })
      ui.resumeAuto()
    } else {
      update((s) => {
        if (s.active) pauseWorkout(s.active)
      })
      ui.pauseAuto()
    }
  }
  const openViewMenu = () =>
    menuSheet({
      sections: [
        {
          items: [
            {
              icon: 'gear',
              accent: true,
              chevron: true,
              label: 'Workout settings',
              sub: [S.restSec > 0 ? `${fmtRest(S.restSec)} rest` : 'No rest timer', S.sound ? 'Sound' : 'Silent'].join(
                ' · ',
              ),
              onClick: workoutSettingsSheet,
            },
          ],
        },
        {
          items: [
            canPause(A) && {
              icon: paused ? 'play' : 'pause',
              label: paused ? 'Resume workout' : 'Pause workout',
              sub: paused ? undefined : 'The clock and the rest wait for you',
              onClick: togglePause,
            },
            A.backfill &&
              A.entries.length > 0 && { icon: 'checkCircle', label: 'Mark all sets done', onClick: markAllDone },
            { icon: 'plusCircle', label: 'Add exercise', onClick: addExercise },
            { icon: 'note', label: A.note ? 'Edit session note' : 'Add session note', onClick: sessionNoteSheet },
            {
              icon: 'layout',
              label: 'Layout',
              sub: LAYOUT_LABEL[workoutView] || LAYOUT_LABEL.cards,
              onClick: openLayoutMenu,
            },
          ],
        },
        {
          more: [
            {
              items: [
                !editing && {
                  icon: 'clipboard',
                  label: 'Add routine',
                  sub: 'Bring another routine into this session',
                  onClick: addRoutineToSessionSheet,
                },
                { icon: 'pencil', label: 'Rename workout', onClick: renameWorkoutSheet },
                gymSwitchable && {
                  icon: 'house',
                  label: 'Gym',
                  sub: gymNow ? gymLabel(gymNow) : 'Pick a gym',
                  onClick: openGymMenu,
                },
                noProgSwitchable && {
                  icon: 'chartLineSlash',
                  label: 'Don’t count for progression',
                  sub: 'Every exercise in this workout',
                  on: sessionNoProg(A),
                  onClick: toggleSessionNoProg,
                },
              ],
            },
          ],
        },
      ],
    })
  return { discardWorkout, gymSwitchable, gymShown, sessionPin, openGymMenu, togglePause, openViewMenu }
}
