import { useEffect, useId, useState } from 'react'
import type { AppState } from '../../lib/domain-types.ts'
import { isLiveEntry } from '../workout-block-types.ts'
import { useStore } from '../../store/useStore.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { useUI } from '../../store/useUI.ts'
import { exOr } from '../../lib/exercises.ts'
import { lastEntryFor, modeOf, setSpanAt } from '../../lib/history.ts'
import { filmSetSheet } from '../../components/SetVideo.tsx'
import { hasWorkoutMedia } from '../../components/WorkoutThumb.tsx'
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
import ExerciseInfo from './ExerciseInfo.tsx'
import ExerciseHeader from './ExerciseHeader.tsx'
import SetsCard from './SetsCard.tsx'
import { setMenu } from './set-menu.ts'
import { openExerciseMenu } from './exercise-menu.ts'
import { blockSay } from './block-say.ts'
import { blockPlates } from './block-plates.ts'
import { blockColumns } from './set-columns.ts'
import { blockEdits } from './block-edits.ts'
import type { ExerciseBlockProps, BlockCtx } from './block-ctx.ts'

/* ---------- one exercise block (reps: weight×reps · time: a held duration · cardio: duration+speed) ---------- */
// `compact` shrinks the block for a superset member; `dense` (compact view) goes further and
// drops everything that is not a set you are logging — media, tag chips, the note lines, the
// "last time" recap and the progression line — leaving the name, the ⋯ menu, the one-line plan
// the rows are measured against, and the sets.
// Nothing dropped is lost: it is all still on the ⋯ menu, or one ⋮ switch back to list/cards.
export default function ExerciseBlock(props: ExerciseBlockProps) {
  const { entryIdx, compact, listed, dense, editing } = props
  // The block reads the state as its exercise sees it (lib/ex-unit.js): in the exercise's own
  // weight unit when it has one (#657), so its rows, steppers, plates, owned weights, "last time"
  // and records all speak that unit. Every change goes through inEntryUnit or the parent's
  // onField (mutEntry), which store it back in the profile's unit.
  const live = useStore((s) => s.S)
  const S: AppState = exView(sessionGymView(live), live.active?.entries[entryIdx]?.id ?? '') ?? live
  const update = useStore((s) => s.update)
  const working = useUI((s) => s.work)
  const restEnds = useUI((s) => s.timer?.endsAt)
  const swipeHint = useUI((s) => (s.swipeHint?.idx === entryIdx ? s.swipeHint : null))
  const setFlash = useUI((s) => (s.setFlash?.idx === entryIdx ? s.setFlash : null))
  const optsId = useId()
  const shown = S.active?.entries[entryIdx]
  // The set whose form video plays under its row (SetVideo.tsx), by index; one at a time.
  const [videoAt, setVideoAt] = useState<number | null>(null)
  // Rows are keyed by index: one added or removed above would put the player under another set.
  const rowCount = shown?.sets?.length
  useEffect(() => {
    setVideoAt(null)
  }, [rowCount])
  // The parent draws a block for an entry of the running session only.
  if (!isLiveEntry(shown)) return null
  const entry = shown
  const ex = exOr(entry.id)
  // The compact layout gets the small still too (Discord 11-02), unless animations are off: a
  // glance at which machine it is, with How to do it a tap away.
  const thumb = (dense ? S.gifSize !== 'off' : S.gifSize === 'mini') && hasWorkoutMedia(ex)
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
  // The number is the heaviest logged set, or the working weight you kept.
  // On an assistance machine the best is the least help, and a 0 on either side means "nothing
  // logged" rather than a record (issue #232).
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
  // What the progression policy decided for this session, and why (issue #17). Computed when
  // the session was built so the reason matches the numbers already in the rows.
  const plan = entry.plan
  // Rows set for today by a session target (#972) are not the policy's, so its "why" would explain
  // numbers that are not on screen. The plan line below still shows what the routine asks for.
  const guidance = entry.sessionTarget ? null : progressionGuidance(plan)
  // Zero added weight must stay editable: a bodyweight set can become weighted
  // later, or return to zero without losing its load control (issue #460).
  const cfg = { ...(entry.target || {}), id: entry.id }
  const edits = blockEdits({ entryIdx, entry, S, update })
  const cols = blockColumns({ S, entry, ex, mode, cardio, timed, cfg, meaning })
  // Which of the optional control groups this profile wants on screen (Settings → During a
  // workout → Workout controls). The lean default keeps the sets and one "more" button; each
  // switch brings one of the old always-visible button rows back.
  const wc = workoutControls(S)
  const plates = blockPlates({ S, entry, ex, cfg, mode, editing, perSide: cols.perSide })
  // Form videos are a module (Settings → Modules): off, nothing offers to film; filmed ones stay.
  const videosOn = isOn(S, 'videos')
  // Settings → Modules → Effort off: no cardio chip either (the set menu keeps its row).
  const effortOn = isOn(S, 'effort')
  const say = blockSay({ S, entry, entryIdx, ex, compact, listed, trends })
  const { setTitle } = say
  // A timed per-side hold is one set over two rows; its video sits on the first of them.
  const filmSet = (i: number) => {
    const at = setSpanAt(entry.sets, i)[0]
    filmSetSheet({ entry: entryIdx, set: at }, `Film ${setTitle(entry.sets[at], at)}`)
  }
  const swipeOn = !!wc.swipeSets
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
    working,
    restEnds,
    swipeHint,
    setFlash,
    optsId,
    videoAt,
    setVideoAt,
    videosOn,
    effortOn,
    swipeOn,
    filmSet,
    openMore: () => openExerciseMenu(ctx),
    openSetMenu: (s, i) => setMenu(ctx)(s, i),
  }
  return (
    <>
      <ExerciseHeader ctx={ctx} />
      {/* compact view drops everything from here to the sets card — it is all still on the ⋯ menu
        (note, details, history, bar weight, progression) or is display-only (tags, "last time"). */}
      {!dense && <ExerciseInfo ctx={ctx} />}
      <SetsCard ctx={ctx} />
    </>
  )
}
