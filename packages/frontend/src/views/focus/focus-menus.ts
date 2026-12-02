// The two menus of the Focus card, as data for either menu sheet (FocusView.tsx and
// FocusView.solid.tsx). Like focus-actions.ts they act on the snapshot they were opened with. The
// sheets a row opens are handed in, each side's own.
import type { MenuSectionOf } from '../../components/sheets/menu-model.ts'
import { exerciseNameClass, exerciseNameFor } from '../../lib/exercise-name.ts'
import { exOr } from '../../lib/exercises.ts'
import { fmtNum } from '../../lib/format.ts'
import { EFFORT } from '../../lib/history.ts'
import type { SlotCfg } from '../../lib/history.ts'
import { isFailureSet, isWarmupRow, toggleFailure } from '../../lib/workout-model.ts'
import { youtubeSearchUrl } from '../../lib/youtube.ts'
import { focusActions, type EffortPicker, type FocusSnapshot } from './focus-actions.ts'
import { addBurstTo, addDropTo, slotOf, toggleWarmup } from './focus-sets.ts'

/** Text only, so it fits the React and the Solid menu sheet. */
interface FocusMenu {
  title: string
  titleClass?: string
  sections: MenuSectionOf<string>[]
}

interface ExerciseMenuSheets {
  exerciseNoteSheet: (entryIdx: number) => unknown
  exerciseHistorySheet: (exId: string) => unknown
  barWeightSheet: (exId: string, cfg: SlotCfg) => unknown
  openExternal: (url: string | null | undefined) => unknown
}

// Laid out like the Cards layout's menu (Workout.tsx): what you do mid-set first, the rest under
// More, Remove last. Details is the ⓘ beside the ⋯ in the card's header, so it is not here twice.
export function exerciseMenu(at: FocusSnapshot, open: ExerciseMenuSheets): FocusMenu {
  const { entry, onNoProg, onPairNext, onPairPrev } = at
  const { addSet, addWarmup } = focusActions(at)
  const ex = exOr(entry.id)
  return {
    title: exerciseNameFor(ex),
    // Title-cased like the card's own heading and the Cards layout's menu, not the stored lower case.
    titleClass: exerciseNameClass(ex),
    sections: [
      {
        items: [
          { icon: 'plus', label: 'Add set', onClick: addSet },
          { icon: 'sunrise', label: 'Add warm-up set', onClick: addWarmup },
          {
            icon: 'note',
            label: entry.note ? 'Edit note' : 'Add note',
            onClick: () => void open.exerciseNoteSheet(at.entryIdx),
          },
          { icon: 'swap', label: 'Swap exercise', onClick: at.onSwap, disabled: at.busy },
          { icon: 'history', label: 'History', onClick: () => void open.exerciseHistorySheet(entry.id) },
        ],
      },
      {
        more: [
          {
            title: 'Exercise',
            items: [
              at.onProgressionSettings && {
                icon: 'slider',
                label: 'Exercise settings',
                sub: 'Sets, reps, rest, progression',
                onClick: at.onProgressionSettings,
              },
              at.mode === 'reps' && {
                icon: 'plate',
                label: 'Plate loading',
                onClick: () => void open.barWeightSheet(entry.id, slotOf(entry)),
              },
              youtubeSearchUrl(ex) && {
                icon: 'play',
                label: 'Watch on YouTube',
                sub: 'Opens a search for good form',
                onClick: () => void open.openExternal(youtubeSearchUrl(exOr(entry.id))),
              },
            ],
          },
          {
            title: 'Order and supersets',
            items: [
              onPairPrev && { icon: 'link', label: 'Make superset with previous', onClick: onPairPrev },
              onPairNext && { icon: 'link', label: 'Make superset with next', onClick: onPairNext },
            ],
          },
          {
            title: 'This session',
            items: [
              onNoProg && {
                icon: 'chartLineSlash',
                label: 'Don’t count for progression',
                sub: 'This exercise, this session only',
                on: entry.noProg === true,
                onClick: () => onNoProg(entry.noProg !== true),
              },
            ],
          },
        ],
      },
      {
        items: [
          { icon: 'trash', label: 'Remove exercise', onClick: at.onRemoveExercise, danger: true, disabled: at.busy },
        ],
      },
    ],
  }
}

// In the same order as the Cards layout's set menu: effort, then what goes on top of the set,
// the phase under More, Delete last.
export function setMenu(at: FocusSnapshot, openEffort: EffortPicker): FocusMenu {
  const { entry, mode, onMutateSet, set, setIdx } = at
  return {
    title: `Set ${setIdx + 1}`,
    sections: [
      {
        items: [
          !isWarmupRow(set) &&
            mode !== 'cardio' && {
              icon: 'gauge',
              label: 'Taken to failure',
              sub: 'Nothing left in the tank',
              on: isFailureSet(set),
              onClick: () => onMutateSet(setIdx, toggleFailure),
            },
          // Cardio rates in RPE from here, as in the list's set menu (Workout.tsx): no column to spare.
          !isWarmupRow(set) &&
            mode === 'cardio' && {
              icon: 'gauge',
              label: 'How hard it felt',
              sub: set.rpe != null ? EFFORT.rpe.hd + ' ' + fmtNum(set.rpe) : 'Not rated yet',
              onClick: () => focusActions(at).rateCardio(openEffort),
            },
          {
            icon: 'arrowDown',
            label: 'Add drop set',
            onClick: () => onMutateSet(setIdx, (row) => addDropTo(row, entry.target)),
          },
          {
            icon: 'bolt',
            label: 'Add burst',
            onClick: () => onMutateSet(setIdx, (row) => addBurstTo(row, entry.target, at.S.restPauseSec)),
          },
        ],
      },
      {
        more: [
          {
            items: [
              {
                icon: 'flame',
                label: isWarmupRow(set) ? 'Mark as work set' : 'Mark as warm-up',
                onClick: () => onMutateSet(setIdx, toggleWarmup),
              },
            ],
          },
        ],
      },
      {
        items: [
          {
            icon: 'trash',
            label: 'Delete set',
            danger: true,
            disabled: entry.sets.length <= 1,
            onClick: () => at.onRemoveSetAt(setIdx),
          },
        ],
      },
    ],
  }
}
