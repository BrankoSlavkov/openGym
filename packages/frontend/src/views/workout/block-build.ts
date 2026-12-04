// Everything one exercise block reads (block-ctx.ts), worked out from the profile in one place for
// the React block (ExerciseBlock.tsx) and the Solid one (ExerciseBlock.tsx). What differs per
// framework comes in: the UI slices, the block's own state, and the sheets its menus open.
import type { UIState } from '../../store/useUI.ts'
import type { AppState, SetRow } from '../../lib/domain-types.ts'
import type { SetPlace } from '../../lib/set-videos.ts'
import { isLiveEntry } from '../workout-block-types.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { exOr } from '../../lib/exercises.ts'
import { lastEntryFor, modeOf, setSpanAt } from '../../lib/history.ts'
import { progressionGuidance } from '../../lib/progression-copy.ts'
import { sessionHistory } from '../../lib/backfill.ts'
import { isWarmupRow, isSideSet } from '../../lib/workout-model.ts'
import { entryDbLoad } from '../../lib/dumbbells.ts'
import { sessionGymView } from '../../lib/gym-inventory.ts'
import { exView } from '../../lib/ex-unit.ts'
import { setTrendOn, setTrendsFor } from '../../lib/set-trend.ts'
import { formulaOf } from '../../lib/onerm.ts'
import { recordBaseline, entryRecords, recordHint, liveRecordsOn, recordHintsOn } from '../../lib/set-records.ts'
import { isOn } from '../../lib/modules.ts'
import type { Update } from './store-types.ts'
import { blockSay } from './block-say.ts'
import { blockPlates } from './block-plates.ts'
import { blockColumns } from './set-columns.ts'
import { blockEdits } from './block-edits.ts'
import type { ExerciseBlockProps, BlockCtx } from './block-ctx.ts'

export interface BlockInput {
  props: ExerciseBlockProps
  /** The profile as stored (S). */
  live: AppState
  update: Update
  working: UIState['work']
  restEnds: number | undefined
  swipeHint: UIState['swipeHint']
  setFlash: UIState['setFlash']
  optsId: string
  /** The set whose form video plays under its row, by index; one at a time. */
  videoAt: number | null
  setVideoAt: (at: number | null) => void
  /** Each framework's own pieces: whether there is a still to show, its sheets and menus. */
  hasWorkoutMedia: (ex: BlockCtx['ex']) => boolean
  filmSetSheet: (at: SetPlace, title: string) => unknown
  openMore: (ctx: BlockCtx) => void
  openSetMenu: (ctx: BlockCtx, s: SetRow, i: number) => void
}

/** The block's context, or null when its entry is not one of the running session (nothing is drawn). */
export function buildBlockCtx(input: BlockInput): BlockCtx | null {
  const { props, live, update } = input
  const { entryIdx, compact, listed, dense, editing } = props
  // The block reads the state as its exercise sees it (lib/ex-unit.js): in the exercise's own
  // weight unit when it has one (#657), so its rows, steppers, plates, owned weights, "last time"
  // and records all speak that unit. Every change goes through inEntryUnit or the parent's
  // onField (mutEntry), which store it back in the profile's unit.
  const S: AppState = exView(sessionGymView(live), live.active?.entries[entryIdx]?.id ?? '') ?? live
  const shown = S.active?.entries[entryIdx]
  // The parent draws a block for an entry of the running session only.
  if (!isLiveEntry(shown)) return null
  const entry = shown
  const ex = exOr(entry.id)
  // The compact layout gets the small still too (Discord 11-02), unless animations are off: a
  // glance at which machine it is, with How to do it a tap away.
  const thumb = (dense ? S.gifSize !== 'off' : S.gifSize === 'mini') && input.hasWorkoutMedia(ex)
  const mode = modeOf({ ...(entry.target || {}), id: entry.id })
  const cardio = mode === 'cardio'
  const timed = mode === 'time'
  // The history the rows were built from: before the session's day when it is logged into the
  // past (sessionHistory), so "last time", the best set and the Best chip are not from later on.
  const H = sessionHistory(S)
  // The routine's own last session of this exercise (or any, for a routine that has none), the
  // same one the rows and the progression line were built from (#216).
  const last = lastEntryFor(H, entry.id, entry.rid)
  // Each finished set against the same set last time (#907, lib/set-trend.js): a small arrow on
  // the set's number, said in words to a screen reader. Settings → Workout can switch it off.
  const trends = setTrendOn(S) ? setTrendsFor(entry, last, { formula: formulaOf(S) }) : null
  // Read in the meaning this session logs a dumbbell weight in (lib/dumbbells.js), so a past
  // "40 total" is not a record a "22 each" set has to beat.
  const meaning = entryDbLoad(entry)
  // Records on the set (lib/set-records.js): the trophy on a set the moment it is ticked, and the
  // quiet line before the next one saying how close it is. Rep work only, and not while a saved
  // workout is being corrected: its records are History's to show.
  const recBase =
    mode === 'reps' && !editing && (liveRecordsOn(S) || recordHintsOn(S))
      ? recordBaseline(H, entry.id, { as: meaning, formula: formulaOf(S) })
      : null
  const recs = recBase && liveRecordsOn(S) ? entryRecords(entry, recBase, formulaOf(S)) : null
  const hintAt = recBase && recordHintsOn(S) ? entry.sets.findIndex((x) => !x.done && !isWarmupRow(x)) : -1
  const hint =
    hintAt >= 0
      ? (() => {
          const row = entry.sets[hintAt]
          // A per-side row is planned as one load for both sides: its first open side speaks for it.
          const side = isSideSet(row) ? (!row.sides.L.done ? row.sides.L : row.sides.R) : (row ?? {})
          return recordHint({ w: side.w, r: side.r }, recBase, formulaOf(S))
        })()
      : null
  // Rows set for today by a session target (#972) are not the policy's, so its "why" would explain
  // numbers that are not on screen. The plan line still shows what the routine asks for.
  const guidance = entry.sessionTarget ? null : progressionGuidance(entry.plan)
  // Zero added weight must stay editable: a bodyweight set can become weighted
  // later, or return to zero without losing its load control (issue #460).
  const cfg = { ...(entry.target || {}), id: entry.id }
  const edits = blockEdits({ entryIdx, entry, S, update })
  const cols = blockColumns({ S, entry, ex, mode, cardio, timed, cfg, meaning })
  // Which of the optional control groups this profile wants on screen (Settings → During a
  // workout → Workout controls).
  const wc = workoutControls(S)
  const plates = blockPlates({ S, entry, ex, cfg, mode, editing, perSide: cols.perSide })
  const say = blockSay({ S, entry, entryIdx, ex, compact, listed, trends })
  const { setTitle } = say
  // A timed per-side hold is one set over two rows; its video sits on the first of them.
  const filmSet = (i: number) => {
    const at = setSpanAt(entry.sets, i)[0]
    void input.filmSetSheet({ entry: entryIdx, set: at }, `Film ${setTitle(entry.sets[at], at)}`)
  }
  const ctx: BlockCtx = {
    ...props,
    ...edits,
    ...cols,
    ...plates,
    ...say,
    S,
    update,
    entry,
    ex,
    mode,
    cardio,
    timed,
    thumb,
    H,
    last,
    meaning,
    trends,
    recBase,
    recs,
    hintAt,
    hint,
    guidance,
    cfg,
    wc,
    working: input.working,
    // Only the swipe reset uses the rest clock. A new rest doesn't change the block's content.
    get restEnds() {
      return input.restEnds
    },
    swipeHint: input.swipeHint,
    setFlash: input.setFlash,
    optsId: input.optsId,
    videoAt: input.videoAt,
    setVideoAt: input.setVideoAt,
    // Form videos are a module (Settings → Modules): off, nothing offers to film; filmed ones stay.
    videosOn: isOn(S, 'videos'),
    // Settings → Modules → Effort off: no cardio chip either (the set menu keeps its row).
    effortOn: isOn(S, 'effort'),
    swipeOn: !!wc.swipeSets,
    filmSet,
    openMore: () => input.openMore(ctx),
    openSetMenu: (s, i) => input.openSetMenu(ctx, s, i),
  }
  return ctx
}
