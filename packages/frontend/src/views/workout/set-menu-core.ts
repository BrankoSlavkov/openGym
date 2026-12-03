import type { SetRow } from '../../lib/domain-types.ts'
import { setLabel, EFFORT, canBeWarmup, setSpanAt } from '../../lib/history.ts'
import { fmtNum } from '../../lib/format.ts'
import { ownSetRest } from '../../lib/supersetFlow.ts'
import { setVideoOf } from '../../lib/set-videos.ts'
import { fmtClip } from '../../lib/media-refs.ts'
import { fmtRest } from '../../lib/duration.ts'
import { isWarmupRow, isFailureSet, isDropSet, isRestPauseSet, isClusterSet } from '../../lib/workout-model.ts'
import { setNoteOf } from '../../lib/set-notes.ts'
import { setTagOf, setTagName } from '../../lib/set-tags.ts'
import { tempoOf, normalizeTempo } from '../../lib/tempo.ts'
import { setSheetsWith, type SetMenuParts } from './set-sheets-core.ts'
import type { BlockCtx } from './block-ctx.ts'

// A set's menu (the tap on its number), for the React menu sheet (set-menu.ts) and the Solid one
// (set-sheets.solid.tsx), each with its own sheets (set-sheets-core.ts SetMenuParts).
export function setMenuWith<N>(ctx: BlockCtx, parts: SetMenuParts<N>) {
  const {
    entry,
    entryIdx,
    mode,
    cardio,
    editing,
    speedUnit,
    videosOn,
    setNumOf,
    sideTagOf,
    onField,
    onCopySetAt,
    onRemoveSetAt,
    toggleFailureAt,
    addDropRow,
    addBurstRow,
    setPhaseAt,
    setTempoAt,
    setVideoAt,
    filmSet,
  } = ctx
  const { tagSheet, openSetRest, setRestDefault } = setSheetsWith(ctx, parts)
  const openSetMenu = (s: SetRow, i: number) => {
    const warm = isWarmupRow(s)
    const sideTag = sideTagOf(s)
    const ownRestHere = ownSetRest(entry.sets[setSpanAt(entry.sets, i)[0]])
    const spanStart = setSpanAt(entry.sets, i)[0]
    const video = setVideoOf(entry.sets[spanStart])
    const noteHere = setNoteOf(entry.sets[spanStart])
    const tagHere = setTagOf(entry.sets[spanStart])
    const tagItem = {
      icon: 'palette',
      label: 'Colour tag',
      sub: tagHere ? `${tagHere.shape} ${setTagName(tagHere.id)}` : 'Your own code for this set',
      onClick: () => tagSheet(spanStart, warm ? 'Warm-up' : `Set ${setNumOf(s, i)}`),
    }
    parts.menuSheet({
      title: warm ? 'Warm-up' : sideTag ? `Set ${setNumOf(s, i)} (${sideTag})` : `Set ${setNumOf(s, i)}`,
      subtitle: setLabel(entry.id, s, entry.target, speedUnit),
      // What you do to a set mid-workout comes first (failure, a drop or a burst on top, a copy);
      // the phase and the set's own rest are rarer and fold under More (v1.4.4). Remove stays last.
      sections: [
        {
          items: [
            // Taken to failure: a toggle with its check, like the menu's other on/off rows. It counts
            // as RIR 0 wherever effort is read, unless a rating was logged on the set. A timed
            // per-side pair is one set, so both halves get it.
            !warm &&
              mode !== 'cardio' && {
                icon: 'gauge',
                label: 'Taken to failure',
                sub: 'Nothing left in the tank',
                on: isFailureSet(s),
                onClick: () => toggleFailureAt(i),
              },
            // Cardio's effort lives here, not in a column (the third one is the incline): RPE only,
            // whatever the profile logs, since reps in reserve mean nothing on a treadmill. Stored as
            // `rpe` on the set, which the fatigue model already reads (recovery.ts via rirOf).
            !warm &&
              cardio && {
                icon: 'gauge',
                label: 'How hard it felt',
                sub: s.rpe != null ? EFFORT.rpe.hd + ' ' + fmtNum(s.rpe) : 'Not rated yet',
                onClick: () =>
                  parts.effortPickerSheet('rpe', s.rpe ?? null, (nv) => onField(i, 'rpe', nv), { cardio: true }),
              },
            !warm &&
              mode === 'reps' &&
              !isRestPauseSet(s) && {
                icon: 'arrowDown',
                label: 'Drop set',
                sub: '+ Drop',
                onClick: () => addDropRow(i),
              },
            !warm &&
              mode === 'reps' &&
              !isDropSet(s) &&
              (isClusterSet(s)
                ? { icon: 'bolt', label: 'One more mini-set', sub: '+ Mini-set', onClick: () => addBurstRow(i) }
                : { icon: 'bolt', label: 'Rest-pause burst', sub: '+ Burst', onClick: () => addBurstRow(i) }),
            onCopySetAt && { icon: 'copy', label: 'Copy this set', onClick: () => onCopySetAt(i) },
            // Your own form video (v1.4.4). Up here rather than under More: it is filmed while the
            // set happens, one tap from the number; once there is one, the same row plays it.
            !videosOn
              ? null
              : video
                ? {
                    icon: 'play',
                    label: 'Watch your video',
                    sub: video.dur != null ? fmtClip(video.dur) : undefined,
                    onClick: () => setVideoAt(spanStart),
                  }
                : {
                    icon: 'camera',
                    label: 'Film this set',
                    sub: 'Check your form later',
                    onClick: () => filmSet(i),
                  },
            // A word about this one set (lib/set-notes.ts), kept with the workout.
            {
              icon: 'note',
              label: noteHere ? 'Edit note' : 'Note',
              sub: noteHere || 'A word about this set',
              onClick: () => parts.setNoteSheet(entryIdx, spanStart, warm ? 'Warm-up' : `Set ${setNumOf(s, i)}`),
            },
            // A colour of your own for this set (lib/set-tags.js): up here once the set has one, under
            // More until then, so the menu stays as it was for everyone who never uses it.
            tagHere && tagItem,
          ],
        },
        {
          more: [
            {
              items: [
                // A warm-up logged as a work set (or the other way round) changes phase here. Reps sets
                // only, the kind a warm-up is added as; one work set always stays. A per-side set keeps
                // its two sides either way (#575), so it goes back and forth like any other.
                !warm &&
                  mode === 'reps' &&
                  canBeWarmup(s) &&
                  entry.sets.some((x, j) => j !== i && !isWarmupRow(x)) && {
                    icon: 'sunrise',
                    label: 'Make it a warm-up set',
                    onClick: () => setPhaseAt(i, true),
                  },
                warm &&
                  mode === 'reps' && {
                    icon: 'dumbbell',
                    label: 'Count it as a working set',
                    onClick: () => setPhaseAt(i, false),
                  },
                // Just this set's tempo, this session (#572): a slow first set, a paused one at the end.
                !warm &&
                  mode === 'reps' && {
                    icon: 'stopwatch',
                    label: 'Tempo',
                    sub: tempoOf(entry.target, entry.sets[spanStart]) || 'None',
                    onClick: () =>
                      parts.tempoSheet({
                        title: 'Tempo for this set',
                        value: tempoOf(entry.target, entry.sets[spanStart]),
                        clearLabel: normalizeTempo(entry.target?.tempo)
                          ? `Like the exercise (${normalizeTempo(entry.target?.tempo)})`
                          : 'No tempo',
                        onDone: (v: string | null) => setTempoAt(spanStart, v),
                      }),
                  },
                // Just this set's rest, this session (#609): a long one before the top set, none after a light one.
                !editing && {
                  icon: 'timer',
                  label: 'Rest after this set',
                  sub:
                    ownRestHere == null
                      ? `Default (${fmtRest(setRestDefault(i))})`
                      : ownRestHere === 0
                        ? 'No timer'
                        : fmtRest(ownRestHere),
                  onClick: () => openSetRest(i),
                },
                !tagHere && tagItem,
              ],
            },
          ],
        },
        {
          items: [
            {
              icon: 'trash',
              label: 'Remove this set',
              danger: true,
              disabled: !editing && entry.sets.length <= setSpanAt(entry.sets, i)[1],
              onClick: () => onRemoveSetAt(i),
            },
          ],
        },
      ],
    })
  }
  return openSetMenu
}
