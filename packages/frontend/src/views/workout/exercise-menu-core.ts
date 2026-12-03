import { EXIDX } from '../../lib/exercises.ts'
import { exerciseNameText, fmtDate } from '../../lib/format.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { ownExerciseRest } from '../../lib/supersetFlow.ts'
import { filmTarget } from '../../lib/set-videos.ts'
import { fmtRest } from '../../lib/duration.ts'
import { youtubeSearchUrl } from '../../lib/youtube.ts'
import { openExternal } from '../../components/custom-media-core.ts'
import type { SlotCfg } from '../../lib/history.ts'
import type { MenuSectionOf } from '../../components/sheets/menu-model.ts'
import type { BlockCtx } from './block-ctx.ts'

// The exercise's ⋯ menu as data, text only, so it fits the React menu sheet (exercise-menu.ts) and
// the Solid one (ExerciseBlock.solid.tsx). The sheets its rows open are handed in, each side's own.
export interface ExerciseMenuSheets {
  exerciseNoteSheet: (entryIdx: number) => unknown
  exerciseHistorySheet: (exId: string) => unknown
  exerciseDetailSheet: (ex: BlockCtx['ex']) => unknown
  barWeightSheet: (exId: string, cfg?: SlotCfg | null) => unknown
}

export interface ExerciseMenu {
  title: string
  titleClass: string
  sections: MenuSectionOf<string>[]
}

export function exerciseMenuOptions(ctx: BlockCtx, open: ExerciseMenuSheets): ExerciseMenu {
  const {
    S,
    entry,
    entryIdx,
    ex,
    last,
    guidance,
    cfg,
    plateLoading,
    loadSummary,
    videosOn,
    setTitle,
    filmSet,
    busy,
    onSwap,
    onSwapBackup,
    onAddWarmup,
    onKeepWarmups,
    onRest,
    onAskCoach,
    onProgressionSettings,
    routineUpdate,
    onPairPrev,
    onPairNext,
    onMoveUp,
    onMoveDown,
    canMoveUp,
    canMoveDown,
    onNoProg,
    onRemoveExercise,
  } = ctx
  // Everything about this exercise that is not a set you are logging right now lives behind one
  // button. What used to be a row of buttons in the header, a chip under the bar, a strip of
  // three under the sets and four more below the card is a single list you open once a session.
  // Since v1.4.4 it leads with the handful you reach for at the gym (note, swap, warm-up, rest,
  // history) and folds the rest under one More row (MenuSheet's `more`): the exercise's
  // settings, the how-to, the order of the session and the progression toggle. Remove stays
  // last, on its own.
  // The exercise's own rest, or the default it falls back to (lib/supersetFlow.js restSecFor).
  const ownRest = ownExerciseRest(entry.target)
  const restSub = ownRest === 0 ? 'No timer' : ownRest ? fmtRest(ownRest) : `Default (${fmtRest(S.restSec)})`
  const backups = (entry.target?.subs || []).flatMap((id) => {
    const b = EXIDX[id]
    return b && b.id !== entry.id ? [b] : []
  })
  const filmAt = videosOn ? filmTarget(entry) : -1
  return {
    title: exerciseNameFor(ex),
    titleClass: exerciseNameClass(ex),
    sections: [
      {
        items: [
          {
            icon: 'note',
            label: entry.note ? 'Edit note' : 'Add note',
            sub: entry.note || undefined,
            onClick: () => void open.exerciseNoteSheet(entryIdx),
          },
          onSwap && { icon: 'swap', label: 'Swap exercise', onClick: onSwap, disabled: busy },
          // The slot's planned backups (#649), one tap each: the machine is taken, the plan says what next.
          ...(onSwapBackup
            ? backups.map((b) => ({
                icon: 'swap',
                label: `Swap to ${exerciseNameText(b)}`,
                sub: entry.target?.subCfg?.[b.id]
                  ? 'Planned backup, with its own plan'
                  : 'Planned backup, same sets and reps',
                onClick: () => onSwapBackup(b.id),
                disabled: busy,
              }))
            : []),
          { icon: 'sunrise', label: 'Add warm-up set', onClick: onAddWarmup },
          // Today's warm-ups as the routine's own from now on (#525, lib/warmup-ramp.js).
          onKeepWarmups && {
            icon: 'sunrise',
            label: 'Keep these warm-ups',
            sub: 'Saved in the routine, scaled to your work weight',
            onClick: onKeepWarmups,
          },
          onRest && { icon: 'timer', label: 'Rest timer', sub: restSub, onClick: onRest },
          {
            icon: 'history',
            label: 'History',
            sub: last ? 'Last time' + ' ' + fmtDate(last.d) : undefined,
            onClick: () => void open.exerciseHistorySheet(entry.id),
          },
          // The Coach on this exercise, for the rest of this workout (components/WorkoutCoachSheet.jsx).
          onAskCoach && {
            icon: 'sparkles',
            label: 'Ask the Coach',
            sub: 'It hurts, it’s taken, no time, feeling great',
            onClick: onAskCoach,
          },
        ],
      },
      {
        more: [
          {
            title: 'Exercise',
            items: [
              onProgressionSettings && {
                icon: 'slider',
                label: 'Exercise settings',
                sub: guidance ? guidance.policyLabel : 'Sets, reps, rest, progression',
                onClick: onProgressionSettings,
              },
              plateLoading && {
                icon: 'plate',
                label: 'Plate loading',
                sub: loadSummary,
                onClick: () => void open.barWeightSheet(entry.id, cfg),
              },
              { icon: 'info', label: 'How to do it', onClick: () => void open.exerciseDetailSheet(ex) },
              youtubeSearchUrl(ex) && {
                icon: 'play',
                label: 'Watch on YouTube',
                sub: 'Opens a search for good form',
                onClick: () => openExternal(youtubeSearchUrl(ex)),
              },
              routineUpdate && {
                icon: 'clipboard',
                label: 'Update routine',
                sub: routineUpdate.sub,
                onClick: routineUpdate.run,
              },
            ],
          },
          {
            title: 'Order and supersets',
            items: [
              onPairPrev && { icon: 'link', label: 'Make superset with previous', onClick: onPairPrev },
              onPairNext && { icon: 'link', label: 'Make superset with next', onClick: onPairNext },
              onMoveUp && { icon: 'chevronUp', label: 'Move up', onClick: onMoveUp, disabled: busy || !canMoveUp },
              onMoveDown && {
                icon: 'chevronDown',
                label: 'Move down',
                onClick: onMoveDown,
                disabled: busy || !canMoveDown,
              },
            ],
          },
          {
            title: 'This session',
            items: [
              // Your own form video of the set about to be done (lib/set-videos.js filmTarget). Under
              // More here: the set's own menu has it on show, one tap from the set number.
              filmAt >= 0 && {
                icon: 'camera',
                label: 'Film a set',
                sub: setTitle(entry.sets[filmAt], filmAt),
                onClick: () => filmSet(filmAt),
              },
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
          onRemoveExercise && {
            icon: 'trash',
            label: 'Remove exercise',
            onClick: onRemoveExercise,
            danger: true,
            disabled: busy,
          },
        ],
      },
    ],
  }
}
