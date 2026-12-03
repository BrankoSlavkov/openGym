import type { ActiveSession, WorkoutView } from '../../lib/domain-types.ts'
import { useStore } from '../../store/useStore.ts'
import { supersetUnits } from '../../lib/history.ts'
import { nextUnfinishedUnit, stepUnitIndex } from '../../lib/supersetFlow.ts'
import { menuSheet } from '../../components/sheets/MenuSheet.solid.tsx'
import type { Update } from './store-types.ts'

// Moving through the running workout (ActiveWorkout.solid.tsx): Prev, Next, the current exercise, the layout.
export function workoutNav({
  update,
  skipDone,
  workoutView,
  listMode,
  collapseOn,
}: {
  update: Update
  skipDone: boolean
  workoutView: string
  listMode: boolean
  collapseOn: boolean
}) {
  const selectFocusEntry = (idx: number) =>
    update((s) => {
      if (s.active) s.active.cur = idx
    })
  const advanceFocusUnit = () =>
    update((s) => {
      if (!s.active) return
      const next = nextUnfinishedUnit(s.active.entries, supersetUnits(s.active.entries), s.active.cur ?? 0)
      if (next) s.active.cur = next[0]
    })
  const navigateUnit = (direction: number) => {
    const targetFor = (active: ActiveSession | null | undefined) => {
      const at = active?.cur
      if (!active || !Array.isArray(active.entries) || at === undefined || !Number.isInteger(at)) return null
      if (at < 0 || at >= active.entries.length) return null
      const freshUnits = supersetUnits(active.entries)
      const freshUnitIdx = freshUnits.findIndex((candidate) => candidate.includes(at))
      // Cards and Focus may jump over finished exercises (Settings, "Skip completed exercises").
      return freshUnitIdx < 0
        ? null
        : (freshUnits[stepUnitIndex(active.entries, freshUnits, freshUnitIdx, direction, skipDone)]?.[0] ?? null)
    }
    if (targetFor(useStore.getState().S.active) == null) return
    update((s) => {
      const target = targetFor(s.active)
      if (target != null && s.active) s.active.cur = target
    })
  }
  // List mode shows every unit at once, so the "current" exercise is chosen by tapping
  // "Set current" on its header instead of Prev/Next. The bottom Move/Swap/Remove actions
  // keep operating on it, and completing sets still advances it on its own.
  // The tap only moves the mark: the layout stays the one you picked (#641). It used to go back
  // to cards when the list was picked for this session only (#260), and people who chose the list
  // from the ⋮ menu read that as the app throwing their choice away. Cards are one tap away in
  // that same menu.
  const focusUnit = (firstIdx: number) =>
    update((s) => {
      if (!s.active) return
      s.active.cur = firstIdx
    })
  // The header ⋮ re-lays-out the running session without touching the saved default
  // (Settings → During a workout → Workout view). It writes s.active.workoutView, which the
  // render above prefers over S.workoutView.
  const setWorkoutView = (v: WorkoutView) =>
    update((s) => {
      if (s.active) s.active.workoutView = v
    })
  const LAYOUT_LABEL = {
    cards: 'Cards',
    list: 'List',
    compact: 'Compact',
    focus: 'Focus',
  }
  const openLayoutMenu = () =>
    menuSheet({
      title: 'Layout',
      items: [
        { icon: 'layout', label: 'Cards', on: workoutView === 'cards', onClick: () => setWorkoutView('cards') },
        { icon: 'list', label: 'List', on: workoutView === 'list', onClick: () => setWorkoutView('list') },
        {
          icon: 'compact',
          label: 'Compact',
          on: workoutView === 'compact',
          onClick: () => setWorkoutView('compact'),
        },
        { icon: 'target', label: 'Focus', on: workoutView === 'focus', onClick: () => setWorkoutView('focus') },
        listMode && {
          icon: 'minimize',
          label: 'Collapse completed exercises',
          sub: 'Keep the current exercise open',
          on: collapseOn,
          onClick: () =>
            update((s) => {
              if (s.active) s.active.collapseCompleted = !collapseOn
            }),
        },
      ],
    })
  return { selectFocusEntry, advanceFocusUnit, navigateUnit, focusUnit, setWorkoutView, LAYOUT_LABEL, openLayoutMenu }
}
