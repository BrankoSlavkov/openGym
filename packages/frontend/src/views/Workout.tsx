import * as stylex from '@stylexjs/stylex'
import { styles, componentStyles } from './Workout.styles.ts'
import { Fragment, useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  ActiveEntry,
  ActiveSession,
  AppState,
  EquipProfile,
  WorkoutView,
  EntryTarget,
  SetRow,
  SetSide,
} from '../lib/domain-types.ts'
import type { BlockCallbacks, FocusProgress, LiveEntry, SetNumField, Side } from './workout-block-types.ts'
import type { EffortKind, SlotCfg } from '../lib/history.ts'
import { isLiveEntry } from './workout-block-types.ts'
import SwipeCards from '../components/SwipeCards.tsx'
import SwipeRow from '../components/SwipeRow.tsx'
import { useNavigate } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { dayApart, nextSessionIds } from '../lib/day-sessions.ts'
import { workoutControls } from '../lib/workout-controls.ts'
import { useUI } from '../store/useUI.ts'
import type { HoldOwner, UIState, WorkDone } from '../store/useUI.ts'
import { autoHoldsFor, forecastHolds, nextAutoHold } from '../lib/auto-holds.ts'
import { autoRunRestSec } from '../lib/auto-run.ts'
import AutoRunRow from '../components/AutoRunButton.tsx'
import { EXIDX, exOr, betterWeight, isAssisted } from '../lib/exercises.ts'
import { bestsFor, lastRowFor, oddValues } from '../lib/typo-check.ts'
import { usesBar } from '../lib/bar.ts'
import { loadKindFor, baseWeightFor, inventoryFor, rowLoad, sameLoad, plateDelta, dropGrid } from '../lib/plates.ts'
import type { RowLoad } from '../lib/plates.ts'
import { plateText } from '../lib/plate-text.ts'
import {
  effectiveRoutines,
  effectiveRoutineIds,
  lastEntryFor,
  bestWeightFor,
  bestWeightForEntry,
  freestyleConfig,
  pickedExerciseConfig,
  setsDoneActive,
  setUnitsTotal,
  supersetUnits,
  unitOf,
  setLabel,
  modeOf,
  isBw,
  isPerSide,
  repStep,
  EFFORT,
  effortOf,
  stepEffort,
  cascadeWeight,
  liveReramp,
  insertWarmupRow,
  barFloor,
  makeWarmupAt,
  canBeWarmup,
  makeWorkAt,
  removeRowAt,
  removeLastSet,
  setSpanAt,
  copyRowAt,
  copySpanAt,
  insertRowAt,
  pairAdjacent,
  unpairSuperset,
  cleanupSg,
  pinnedNoteFor,
  exNoteFor,
  setsRepsOf,
  sessionVolume,
} from '../lib/history.ts'
import {
  cleanNum,
  fmtNum,
  fmtPlate,
  fmtVol,
  fmtWeight,
  exerciseNameText,
  fmtDate,
  fmtDaysAgo,
  todayISO,
  exCount,
  DAYN,
} from '../lib/format.ts'
import { speedUnitOf, toSpeed, fromSpeed } from '../lib/speed.ts'
import {
  byDistance,
  withCardioBy,
  distUnitOf,
  distLabel,
  toDist,
  fromDist,
  distanceKmOf,
  settleSpeed,
} from '../lib/distance.ts'
import { clampIncline, inclineFrom, INCLINE_STEP, clampLevel, levelFrom, cardioCol } from '../lib/incline.ts'
import { beep, vibrate, unlock } from '../lib/sound.ts'
import { pinState } from '../lib/queue.ts'
import { exerciseNameFor, exerciseNameClass } from '../lib/exercise-name.ts'
import { nameIn, said } from '../lib/a11y-name.ts'
import { api, beacon } from '../lib/api.ts'
import { pyramidRestFor, maxRecordAt, isPyramid, pyramidLabel } from '../lib/pyramid.ts'
import {
  insertionIndexAfterCurrentUnit,
  nextUnfinishedUnit,
  setProgressHighWater,
  supersetFlowStep,
  restAfterSet,
  restOnRecheck,
  restSecFor,
  warmupRestSecFor,
  sideRestFor,
  ownSetRest,
  ownExerciseRest,
  stepUnitIndex,
  advanceAfterTimedRest,
  transitionRestFor,
  restKindAfter,
} from '../lib/supersetFlow.ts'
import Media from '../components/Media.tsx'
import WorkoutScrollAnchor from '../components/WorkoutScrollAnchor.tsx'
import WorkoutChips from '../components/WorkoutChips.tsx'
import type { ExerciseChip } from '../lib/exercise-chips.ts'
import { filmSetSheet, SetVideoBadge, ActiveSetVideo } from '../components/SetVideo.tsx'
import { setVideoOf, filmTarget } from '../lib/set-videos.ts'
import { fmtClip } from '../lib/media-refs.ts'
import { supersetMeta } from '../lib/superset-meta.ts'
import { circuitOf } from '../lib/circuit.ts'
import { circuitLine } from '../lib/circuit-copy.ts'
import CircuitCard from '../components/CircuitCard.tsx'
import { useCircuit } from '../store/useCircuit.ts'
import WorkoutThumb, { hasWorkoutMedia } from '../components/WorkoutThumb.tsx'
import { workoutSettingsSheet } from '../components/WorkoutSettingsSheet.tsx'
import { SessionMapButton } from '../components/SessionMuscles.tsx'
import { durationSheet } from '../components/DurationWheel.tsx'
import { REST_MAX, fmtRest, restWheelValue } from '../lib/duration.ts'
import { youtubeSearchUrl } from '../lib/youtube.ts'
import { openExternal } from '../components/CustomMedia.tsx'
import {
  startFlow,
  exercisePicker,
  exConfigSheet,
  exerciseDetailSheet,
  finishWorkout,
  exitWorkoutEdit,
  workoutCompleteSheet,
  confirmSheet,
  exerciseNoteSheet,
  sessionNoteSheet,
  renameWorkoutSheet,
  swapActiveWorkoutExercise,
  barWeightSheet,
  menuSheet,
  effortPickerSheet,
  exerciseHistorySheet,
  addRoutineToSessionSheet,
  finishWorkoutSheet,
  swapActiveWorkoutToBackup,
  setNoteSheet,
} from '../sheets.tsx'
import { afterScrollRestore, scrollRestorePending } from '../components/Modals.tsx'
import { effortColor } from '../lib/effort.ts'
import Elapsed from '../components/Elapsed.tsx'

import Icon from '../components/Icon.tsx'
import { Button, Check, NumberField } from '../components/ui.tsx'
import { defaultIncrement, weightIncrement, stepWeight } from '../lib/progression.ts'
import { progressionGuidance, whyText } from '../lib/progression-copy.ts'
import { rpeAs } from '../lib/programmes.ts'
import { buildPlannedEntry, buildSessionEntry, plannedConfigOf, builtOutOfProgression } from '../lib/session-start.ts'
import {
  routineChangesFromEntry,
  updateRoutineFromEntry,
  routineSlotIndex,
  ownWarmupsChange,
  keepOwnWarmups,
  replaceSlotExercise,
} from '../lib/routines.ts'
import { ownRowsLine } from '../lib/warmup-ramp.ts'
import { useCoachGate } from '../lib/use-coach-gate.ts'
// Opened in the same tick as the menu closes, like every other sheet from that menu: a sheet that
// opened a moment later (after a dynamic import) took the menu's history entry with it on close.
import { workoutCoachSheet } from '../components/WorkoutCoachSheet.tsx'
import { splitLabel } from '../lib/gym-split.ts'
import { hasConsent } from '../lib/coach.ts'
import { sessionNoProg, setSessionNoProg, setEntryNoProg, joinSessionNoProg } from '../lib/session-noprog.ts'
import { glyphOf } from '../lib/glyphs.ts'
import { markAllSetsDone, sessionHistory } from '../lib/backfill.ts'

import { bestSetFor } from '../lib/exercise-history.ts'

import {
  isWarmupRow,
  isFailureSet,
  toggleFailure,
  isDropSet,
  isRestPauseSet,
  isClusterSet,
  dropsOf,
  clustersOf,
  addDrop,
  addCluster,
  removeDropAt,
  removeClusterAt,
  setDropAt,
  setClusterAt,
  nextDropWeight,
  nextBurstReps,
  isSideSet,
  makeSideSet,
  setSideField,
  toggleSide,
  addSideDrop,
  removeSideDropAt,
  setSideDropAt,
  addSideCluster,
  removeSideClusterAt,
  setSideClusterAt,
  WEIGHT_ORIGIN_MANUAL,
  markWarmupEdited,
} from '../lib/workout-model.ts'
import {
  canMoveActiveWorkoutUnit,
  moveActiveWorkoutUnit,
  canMoveActiveWorkoutEntry,
  moveActiveWorkoutEntry,
} from '../lib/active-workout-order.ts'
import { nextOpenSet, workoutKeyAction } from '../lib/workout-keys.ts'
import { MUSCLE_NAME } from '../lib/muscles.ts'
import FocusView from './FocusView.tsx'
import { startOrPreview } from '../components/StartSheets.tsx'
import { isPaused, canPause, pauseWorkout, resumeWorkout } from '../lib/workout-pause.ts'
import { entryDbLoad, bellsIn, ownedWeightsFor, stepOwned } from '../lib/dumbbells.ts'
import { sessionGymView, gymsOf, activeGym, gymLabel, switchGym, reRoundOpenSets } from '../lib/gym-inventory.ts'
import { gymNoteFor } from '../lib/journal.ts'
import { exView, viewEntry, inEntryUnit } from '../lib/ex-unit.ts'
import { setTrendOn, setTrendsFor, trendGlyph, trendLabel } from '../lib/set-trend.ts'
import { formulaOf } from '../lib/onerm.ts'
import { cues } from '../lib/spoken-cues.ts'
import {
  recordBaseline,
  entryRecords,
  recordHint,
  liveRecordsOn,
  recordHintsOn,
  recordSoundOn,
} from '../lib/set-records.ts'
import { RecordMark, RecordHintLine } from '../components/SetRecord.tsx'
import { setNoteOf } from '../lib/set-notes.ts'
import { SET_TAGS, setTagOf, setTagName, withSetTag } from '../lib/set-tags.ts'
import { isOn } from '../lib/modules.ts'
import CardioEffortChip from '../components/CardioEffortChip.tsx'
import { tempoSheet, tempoGuideSheet, TempoTag } from '../components/Tempo.tsx'
import { tempoOf, normalizeTempo, guideReps } from '../lib/tempo.ts'
import { usesBands, setBandsOf, toggleSetBand } from '../lib/bands.ts'
import { BandChips } from '../components/Bands.tsx'

// How long after a key starts a hold the same key is not yet its "Done" (#133). A USB button
// that bounces, or a double press, sends two presses a moment apart: the first starts the hold,
// and the second logged it at one second.
const HOLD_KEY_GRACE_MS = 1500

/* ---------- start chooser (no active workout) ---------- */
function StartChooser() {
  const nav = useNavigate()
  const S = useStore((s) => s.S)
  // A day trained separately (#908) offers its next session not done yet, as the tab bar's Start
  // does; the combined plan would start every routine of the day as one workout.
  const apart = dayApart(S, todayISO())
  const todayIds = apart ? nextSessionIds(S, todayISO()) || [] : effectiveRoutineIds(S, todayISO())
  const todayRoutines = apart
    ? todayIds.map((id) => S.routines.find((r) => r.id === id)).filter((r) => r !== undefined)
    : effectiveRoutines(S, todayISO())
  const todayName = todayRoutines.map((r) => r.name).join(' + ')
  const todayOvr = S.dayPlan[todayISO()] !== undefined && pinState(S, S.dayPlan[todayISO()]) !== 'done' // a fulfilled pin is no override
  const idSet = new Set(todayIds)
  const others = S.routines.filter((r) => !idSet.has(r.id))
  return (
    <div className="narrow">
      <div className="hdr">
        <div>
          <h1>Start workout</h1>
          <div className="sub">
            {DAYN[new Date().getDay()]} ·{' '}
            {todayRoutines.length ? `today is ${todayName}` : 'rest day, but no one’s stopping you'}
          </div>
        </div>
      </div>
      {todayRoutines.length > 0 && (
        <div className="card" style={{ borderColor: 'var(--acc)' }}>
          <h2 className="accent">
            Today's plan
            {todayOvr ? ' · ' + 'rescheduled' : ''}
          </h2>
          <div className="row between" style={{ marginBottom: 12 }}>
            <div>
              <div className="big">{todayName}</div>
              <div className="muted small">{exCount(todayRoutines.reduce((n, r) => n + r.ex.length, 0))}</div>
            </div>
            <span className="lrow-i" style={{ width: 38, height: 38, borderRadius: 9, fontSize: 'var(--fs-title2)' }}>
              <Icon name={glyphOf(todayRoutines[0]?.emoji)} />
            </span>
          </div>
          <Button variant="primary" icon="play" onClick={() => startOrPreview(todayIds)}>
            {`Start ${todayName}`}
          </Button>
        </div>
      )}
      {others.length > 0 && (
        <>
          <h4 className="sec">Other routines</h4>
          <div className="list">
            {others.map((r) => (
              <div key={r.id} className="item" onClick={() => startOrPreview([r.id])}>
                <span className="lrow-i">
                  <Icon name={glyphOf(r.emoji)} />
                </span>
                <div className="grow">
                  <div className="tt">{r.name}</div>
                  <div className="ss">{exCount(r.ex.length)}</div>
                </div>
                <span className="tag acc">Start</span>
              </div>
            ))}
          </div>
        </>
      )}
      <div style={{ height: 14 }} />
      <Button icon="shuffle" onClick={() => startFlow([])}>
        Freestyle workout (pick as you go)
      </Button>
      {!S.routines.length && (
        <>
          <div style={{ height: 10 }} />
          <Button variant="primary" onClick={() => nav('/plan')}>
            Build a plan first
          </Button>
        </>
      )}
    </div>
  )
}

// The open warm-ups follow the first work set when its weight changes mid-workout (#156,
// lib/history.js liveReramp): 100 → 110 and the rungs not done yet move with it, on this gym's
// plates. A rung you typed yourself or already did stays. `e` is the entry in its own unit.
function rerampOpen(s: AppState, e: ActiveEntry, i: number) {
  if (!e?.sets || isWarmupRow(e.sets[i]) || e.sets.findIndex((x) => !isWarmupRow(x)) !== i) return
  const cfg = { ...(e.target || {}), id: e.id ?? '' }
  if (modeOf(cfg) !== 'reps') return
  const V = exView(s, e.id ?? '')
  e.sets = liveReramp(e.sets, dropGrid(V, cfg), barFloor(V, e.id), isAssisted(cfg))
}

// A set-row column's number as it is shown. Most columns show what is stored; one with a `view`
// (cardio speed, stored in km/h) converts it for the screen.
/** A set row's number column: the field it writes, its step and heading, how it reads and stores. */
interface NumCol {
  f: SetNumField
  step: number
  dec: boolean
  hd: string
  /** An empty field is no value (incline, level), not 0. */
  opt?: boolean
  get?: (s: SetRow | null | undefined) => number | undefined
  view?: (v: number) => number
  store?: (v: number | null) => number | null
}
/** The effort column: the scale it walks and the field it writes (rir or rpe). */
interface EffortCol {
  f: 'rir' | 'rpe'
  eff: EffortKind
  hd: string
}

const viewOf = (col: NumCol, value: number | undefined) => (col.view && value != null ? col.view(value) : value)
// A column that reads its value from the whole row (cardio distance, #887: speed × time on a row
// logged by speed) has `get`; the others read their own field.
/** The number fields one side of a per-side row has. */
type SideNumField = 'w' | 'r' | 'rir' | 'rpe' | 'sec'
const isSideField = (f: SetNumField): f is SideNumField =>
  f === 'w' || f === 'r' || f === 'rir' || f === 'rpe' || f === 'sec'
const sideNum = (sd: SetSide, f: SetNumField) => (isSideField(f) ? sd[f] : undefined)

const valueOf = (col: NumCol, s: SetRow | null | undefined) => (col.get ? col.get(s) : s?.[col.f])

/* ---------- one exercise block (reps: weight×reps · time: a held duration · cardio: duration+speed) ---------- */
// `compact` shrinks the block for a superset member; `dense` (compact view) goes further and
// drops everything that is not a set you are logging — media, tag chips, the note lines, the
// "last time" recap and the progression line — leaving the name, the ⋯ menu, the one-line plan
// the rows are measured against, and the sets.
// Nothing dropped is lost: it is all still on the ⋯ menu, or one ⋮ switch back to list/cards.
// The pause between the left and the right side of one timed per-side set (owner's call): long
// enough to turn over, far shorter than the rest the set earns once both sides are held.
const SWITCH_SIDES_SEC = 10

// The next rung of a skill ladder, offered under the progression line: what it is, and Swap in
// routine, which puts it in this exercise's slot from the next session on (today stays as it is).
function LadderNext({ entry, next }: { entry: LiveEntry; next: string }) {
  const update = useStore((s) => s.update)
  const live = useStore((s) => s.S)
  const routine = entry?.rid ? (live.routines || []).find((r) => r.id === entry.rid) : null
  const slot = routine ? routine.ex.findIndex((x) => x.id === entry.id) : -1
  const [done, setDone] = useState(false)
  const swap = () => {
    update((s) => {
      const r = (s.routines || []).find((x) => x.id === entry.rid)
      const i = r ? r.ex.findIndex((x) => x.id === entry.id) : -1
      const cur = r?.ex[i]
      if (!r || !cur) return
      // Back to the bottom of the range on the new rung, the rule kept.
      r.ex[i] = { ...replaceSlotExercise(cur, next, s, r.id), prog: cur.prog || 'ladder' }
    })
    setDone(true)
    useUI.getState().toast(`${exerciseNameText(EXIDX[next])} is in ${routine?.name} from next time.`)
  }
  return (
    <div className={'ladder-next ' + stylex.props(componentStyles.ladderNext).className} data-ladder-next={next}>
      <Icon name="stairs" className={'ladder-next-i ' + stylex.props(styles.ladderNextI).className} />
      <span className="grow">
        <span className="small dim">Next rung</span>
        <b>{exerciseNameText(EXIDX[next])}</b>
      </span>
      {slot >= 0 && !done && (
        <Button size="sm" variant="tinted" onClick={swap}>
          Swap in routine
        </Button>
      )}
      {done && <Icon name="check" className={'ladder-next-ok ' + stylex.props(styles.ladderNextOk).className} />}
    </div>
  )
}

interface ExerciseBlockProps extends BlockCallbacks {
  entryIdx: number
  compact?: boolean
  listed?: boolean
  dense?: boolean
  onPairPrev?: (() => void) | null
  onPairNext?: (() => void) | null
  onSetRowRef?: (setIdx: number, el: HTMLElement | null) => void
}

function ExerciseBlock({
  entryIdx,
  compact,
  listed,
  dense,
  editing,
  onToggle,
  onToggleSide,
  onField,
  onAddSet,
  onRemoveSet,
  onAddWarmup,
  onKeepWarmups,
  onAskCoach,
  onRemoveSetAt,
  onCopySetAt,
  onStartTimed,
  onPairPrev,
  onPairNext,
  onSetRowRef,
  onProgressionSettings,
  onRest,
  onNoProg,
  routineUpdate,
  onSwap,
  onSwapBackup,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
  onRemoveExercise,
  busy,
}: ExerciseBlockProps) {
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
  // Drops/bursts mutate the row in place — same card, not a new set with its own long rest.
  // A planned exercise (see the exercise's "Intensifier" config) arrives with these already
  // filled in by applyIntensifierPlan; these only add/edit/remove entries live from here on.
  const mutSet = (i: number, fn: (row: SetRow) => SetRow) =>
    update(
      (s) =>
        inEntryUnit(s, entryIdx, (e) => {
          const row = e?.sets?.[i]
          if (e?.sets && row) e.sets[i] = fn(row)
        }),
      true,
    )
  // A row as it is now in the store (not the render's copy), in the exercise's unit.
  const liveRow = (i: number) => {
    const st = useStore.getState().S
    return viewEntry(st, st.active?.entries[entryIdx])?.sets?.[i]
  }
  // Warm-up or work is the row's phase; switching it moves the row to the edge of the warm-ups.
  const setPhaseAt = (i: number, warm: boolean) =>
    update((s) => {
      const e = s.active?.entries[entryIdx]
      if (!e?.sets) return
      e.sets = warm ? makeWarmupAt(e.sets, i) : makeWorkAt(e.sets, i)
    }, true)
  const toggleFailureAt = (i: number) =>
    update((s) => {
      const sets = s.active?.entries[entryIdx]?.sets
      if (!sets) return
      const [start, count] = setSpanAt(sets, i)
      const on = !isFailureSet(sets[i])
      for (let j = start; j < start + count; j++) {
        const row = sets[j]
        if (row && isFailureSet(row) !== on) sets[j] = toggleFailure(row)
      }
    }, true)
  // One set's own rest for this session (#609): null takes it away, 0 is "No timer". It sits on
  // the set's first row, the one the rest flow reads (ownSetRest). The wheel may outlive the
  // set it was opened for, so a Done after the rows moved or the workout changed does nothing.
  const setRestAt = (i: number, sec: number | null) => {
    const at = useStore.getState().S.active
    const ref = { id: at?.id, entryId: at?.entries?.[entryIdx]?.id, rows: at?.entries?.[entryIdx]?.sets?.length }
    return () =>
      update((s) => {
        const e = s.active?.entries?.[entryIdx]
        if (!e?.sets || s.active?.id !== ref.id || e.id !== ref.entryId || e.sets.length !== ref.rows) return
        const row = e.sets[setSpanAt(e.sets, i)[0]]
        if (!row) return
        if (sec == null) delete row.restSec
        else row.restSec = Math.max(0, Math.min(REST_MAX, Math.round(sec)))
      }, true)
  }
  // One set's own tempo for this session (#572): null goes back to the exercise's. On the set's
  // first row, like its rest, with the same guard against a sheet that outlived its rows.
  const setTempoAt = (i: number, tempo: string | null) => {
    const at = useStore.getState().S.active
    const ref = { id: at?.id, entryId: at?.entries?.[entryIdx]?.id, rows: at?.entries?.[entryIdx]?.sets?.length }
    update((s) => {
      const e = s.active?.entries?.[entryIdx]
      if (!e?.sets || s.active?.id !== ref.id || e.id !== ref.entryId || e.sets.length !== ref.rows) return
      const row = e.sets[setSpanAt(e.sets, i)[0]]
      if (!row) return
      const v = normalizeTempo(tempo)
      if (!v || v === normalizeTempo(e.target?.tempo)) delete row.tempo
      else row.tempo = v
    }, true)
  }
  const addDropRow = (i: number) =>
    mutSet(i, (row) => {
      // A unilateral set drops per side (issue #60): addSideDrop seeds each side from its own weight.
      if (isSideSet(row)) {
        const pct = entry.target?.intensifier?.type === 'dropset' ? entry.target.intensifier.pct : undefined
        return addSideDrop(row, pct, dropGrid(S, { ...entry.target, id: entry.id }))
      }
      const drops = dropsOf(row)
      const base = drops.at(-1)?.w ?? (row.w || 0)
      const pct = entry.target?.intensifier?.type === 'dropset' ? entry.target.intensifier.pct : undefined
      // On a weight you can load: the plates you own, else the exercise's step (lib/plates.js).
      return addDrop(row, { w: nextDropWeight(base, pct, dropGrid(S, { ...entry.target, id: entry.id })), r: row.r })
    })
  // A rest-pause row's own reps are always the total across every burst (see
  // applyIntensifierPlan/history.js) — clusters are the breakdown of that total, not extra on
  // top of it — so adding, removing or editing one keeps `r` in step by the same delta.
  const addBurstRow = (i: number) =>
    mutSet(i, (row) => {
      const it = entry.target?.intensifier
      const restSec = it?.type === 'restpause' || it?.type === 'cluster' ? it.restSec : S.restPauseSec || 15
      if (isSideSet(row)) return addSideCluster(row, restSec) // per side, each keeps its own r in step
      const clusters = clustersOf(row)
      const base = clusters.at(-1)?.r ?? (row.r || 0)
      // One more mini-set of a cluster set is another chunk of the same size; a burst halves.
      const added = isClusterSet(row)
        ? (it?.type === 'cluster' ? it.size : undefined) || base || 1
        : nextBurstReps(base)
      return { ...addCluster(row, { r: added, restSec }), r: (row.r || 0) + added }
    })
  // Per-side weight/reps/effort edits (issue #60): patch one side of a unilateral row, keeping
  // the row's aggregate (r/w/done/effort) in step via the model helper so every other reader
  // stays right. The done tick goes through onToggleSide → toggle() instead, so ticking a side
  // still fires the rest timer / auto-advance / workout-complete flow.
  const setSide = (i: number, side: Side, field: string, v: number | null) => {
    if (field !== 'w') return mutSet(i, (row) => markWarmupEdited(setSideField(row, side, field, v), field))
    update(
      (s) =>
        inEntryUnit(s, entryIdx, (e) => {
          if (!e?.sets) return
          const row = setSideField(e.sets[i], side, field, v)
          if (row.sides) row.sides[side].weightOrigin = WEIGHT_ORIGIN_MANUAL
          e.sets[i] = markWarmupEdited(row, field)
          e.sets = cascadeWeight(e.sets, i, v, side, e.target?.backoffStep)
          rerampOpen(s, e, i)
        }),
      true,
    )
  }
  // Drop/burst edits accept an optional `side` ('L'|'R'): present for a per-side row (edits that
  // one limb's drop/burst), absent for a straight row (edits the row's own).
  const removeDrop = (i: number, di: number) =>
    mutSet(i, (row) => (isSideSet(row) ? removeSideDropAt(row, di) : removeDropAt(row, di)))
  const removeCluster = (i: number, ci: number) =>
    mutSet(i, (row) => {
      if (isSideSet(row)) return removeSideClusterAt(row, ci)
      const removed = clustersOf(row)[ci]?.r || 0
      return { ...removeClusterAt(row, ci), r: Math.max(0, (row.r || 0) - removed) }
    })
  const setDropField = (i: number, di: number, field: 'w' | 'r', v: number, side?: Side) =>
    mutSet(i, (row) =>
      isSideSet(row) ? setSideDropAt(row, side ?? '', di, { [field]: v }) : setDropAt(row, di, { [field]: v }),
    )
  const setClusterField = (i: number, ci: number, v: number, side?: Side) =>
    mutSet(i, (row) => {
      if (isSideSet(row)) return setSideClusterAt(row, side ?? '', ci, v)
      const delta = (Number(v) || 0) - (clustersOf(row)[ci]?.r || 0)
      return { ...setClusterAt(row, ci, { r: v }), r: Math.max(0, (row.r || 0) + delta) }
    })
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
  const trendMark = (i: number) => {
    const tr = trends?.[i]
    return tr ? (
      <span className={'settrend ' + (tr.dir > 0 ? 'up' : tr.dir < 0 ? 'down' : 'same')} aria-hidden="true">
        {trendGlyph(tr)}
      </span>
    ) : null
  }
  const trendSay = (i: number, label: string) => {
    const tr = trends?.[i]
    return tr ? label + ', ' + trendLabel(tr, S.unit) : label
  }
  const standingNote = exNoteFor(S, entry.id)
  // A note pinned at the gym you are at (lib/journal.js gymNoteFor): "seat 4" for this machine only.
  const gymNote = gymNoteFor(S, entry.id)
  // An exercise kept per gym (#988): which gym (and brand) its numbers come from today.
  const splitTag = splitLabel(S, entry.id, S.active?.gym?.name)
  // Only worth surfacing while there is still work left: once the exercise is finished, a note
  // telling you what to do in it is behind you, and the block is already long.
  const pinnedNote = entry.sets.some((s) => !s.done) ? pinnedNoteFor(S, entry.id) : null
  // The number is the heaviest logged set, or the working weight you kept.
  // On an assistance machine the best is the least help, and a 0 on either side means "nothing
  // logged" rather than a record (issue #232).
  // Read in the meaning this session logs a dumbbell weight in (lib/dumbbells.js), so a past
  // "40 total" is not a record a "22 each" set has to beat.
  const meaning = entryDbLoad(entry)
  const bestHist = bestWeightFor(H, entry.id, meaning)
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
  const recordLine = (i: number) => (
    <>
      {!!recs?.[i]?.length && <RecordMark kinds={recs[i]} assisted={recBase?.assisted} />}
      {hint && hintAt === i && <RecordHintLine hint={hint} />}
    </>
  )
  const bestKept = H.exWeights?.[entry.id]?.w || 0
  const best = cardio
    ? 0
    : bestHist > 0 && bestKept > 0
      ? betterWeight(entry.id, bestHist, bestKept)
      : Math.max(bestHist, bestKept)
  // What the progression policy decided for this session, and why (issue #17). Computed when
  // the session was built so the reason matches the numbers already in the rows.
  const plan = entry.plan
  // Rows set for today by a session target (#972) are not the policy's, so its "why" would explain
  // numbers that are not on screen. The plan line below still shows what the routine asks for.
  const guidance = entry.sessionTarget ? null : progressionGuidance(plan)
  // The plan this exercise was built from (issue #275), on one quiet line in every view — the
  // routine's "2 × 10" is the thing the rows are measured against. When today's rows open
  // somewhere else, the same line says so: progression moved the sets or reps (a bodyweight
  // climb, a deload, an added set), or they carry last session's reps ("Your last session").
  // An entry built before plans were stamped, and a freestyle one, has no plan to show.
  const planned = entry.planned && mode !== 'cardio' ? entry.planned : null
  const planLine = (() => {
    if (!planned) return null
    const today: EntryTarget = entry.target || {}
    // A pyramid reads as its targets, as on the routine row: "12 · 8 · 6 · Max · 12", never the
    // set count times the first target (#367). Its rows are the plan; nothing moves them.
    if (isPyramid(today))
      return (
        <div className="small dim planline" style={{ marginBottom: 'var(--planline-mb, 4px)' }}>
          {`Plan: ${pyramidLabel(today.pyramid ?? [])}`}
        </div>
      )
    const todaySets = today.sets || planned.sets || 1
    const inPlan = timed
      ? today.sec == null || today.sec === planned.sec
      : today.reps == null ||
        ((planned.repsMin ?? 0) > 0
          ? today.reps >= (planned.repsMin ?? 0) && today.reps <= (planned.reps ?? NaN)
          : today.reps === planned.reps)
    const note =
      todaySets !== (planned.sets || 1) || !inPlan
        ? `today ${setsRepsOf({ mode, sets: todaySets, reps: today.reps, sec: today.sec, m: today.m })}`
        : entry.carried
          ? 'reps from your last session'
          : null
    return (
      <div className="small dim planline" style={{ marginBottom: 'var(--planline-mb, 4px)' }}>
        {/* A session stamped before `planned` kept a carry's metres: today's, not the 20 m default. */}
        {`Plan: ${setsRepsOf({ ...(mode === 'distance' && (today.m ?? 0) > 0 ? { m: today.m } : {}), ...planned, mode })}`}
        {note ? ' · ' + note : ''}
      </div>
    )
  })()
  // What the rows are held against (#173): the last time in this routine (#216), or the best set
  // of the exercise ever logged — after a bad day, "last time" puts the bad day on the screen as
  // the number to beat. Tapping the line switches between the two, and the choice is the
  // profile's (S.logRef), so every exercise and the next session follow it.
  const refBest = S.logRef === 'best'
  const ref = refBest ? bestSetFor(H, entry.id, mode, meaning) : last
  // An exercise logged before only in another mode (reps then, a hold today) has a last time but
  // no best set to hold today's rows against. The line stays and says so: gone, it took the
  // switch back to "Last time" with it, reachable then only from Settings or another card.
  // How long ago reads at a glance (#363): "3 days ago", counted from the session's own day, so a
  // workout logged into the past is not told its last time was "today". The date itself stays
  // in the hover title and in what a screen reader hears.
  const refLabel = refBest ? 'Best set' : 'Last time'
  const refAgo = ref ? fmtDaysAgo(ref.d ?? '', S.active?.d || todayISO()) : ''
  const refSets = ref
    ? ('set' in ref ? [ref.set] : ref.sets).map((s) => setLabel(entry.id, s, ref.target, speedUnitOf(S)))
    : []
  const refText = ref
    ? `${refLabel} (${refAgo}, ${fmtDate(ref.d, true, true)}): ` + refSets.join(', ')
    : refBest && last
      ? 'Best set: nothing logged this way yet'
      : null
  const refAction = refBest ? 'Show last time instead' : 'Show your best set instead'
  // The button's text is the reference, which says nothing about what a tap does; its name
  // carries both, the reference first as it reads on screen, then the switch.
  const refLine = refText ? (
    <button
      type="button"
      className="refline small dim"
      title={refAction}
      aria-label={`${refText}. ${refAction}`}
      onClick={() =>
        update((s) => {
          s.logRef = refBest ? 'last' : 'best'
        })
      }
    >
      <span>
        {ref ? (
          <>
            {refLabel} (
            <time dateTime={ref.d} title={fmtDate(ref.d, true, true)}>
              {refAgo}
            </time>
            ):{' '}
            {refSets.map((l, i) => (
              <Fragment key={i}>
                {i ? ', ' : ''}
                {l}
              </Fragment>
            ))}
          </>
        ) : (
          refText
        )}
      </span>
      <Icon name="history" />
    </button>
  ) : null
  // Zero added weight must stay editable: a bodyweight set can become weighted
  // later, or return to zero without losing its load control (issue #460).
  const cfg = { ...(entry.target || {}), id: entry.id }
  // The tempo of the set up next (or of the last one, once all are done), and its guide.
  const tempoIdx = (() => {
    const k = entry.sets.findIndex((x) => !x.done && !isWarmupRow(x))
    return k >= 0 ? k : entry.sets.length - 1
  })()
  const tempoNow = mode === 'reps' && tempoIdx >= 0 ? tempoOf(entry.target, entry.sets[tempoIdx]) : null
  const openTempoGuide = () => {
    const row = entry.sets[tempoIdx]
    tempoGuideSheet({
      tempo: tempoNow,
      reps: guideReps(row, entry.target),
      name: exerciseNameText(ex),
      onTick: !editing && row && !row.done && !isSideSet(row) ? () => onToggle(tempoIdx) : null,
    })
  }
  const bw = !cardio && isBw(cfg)
  // A unilateral exercise logs each side on its own (issue #60): work rows render as an L and an
  // R sub-row, each with its own weight/reps/effort and done tick. Warm-ups stay single.
  const perSide = mode === 'reps' && isPerSide(cfg)
  // Resistance bands per set (lib/bands.js): band equipment, or switched on in the exercise's settings.
  const bandsHere = mode === 'reps' && usesBands(S, entry.id, entry.target)
  const loadStep = mode === 'reps' ? weightIncrement(cfg, S.unit) : 2.5
  // With the dumbbells you own listed (issue #376), + and − walk from bell to bell — 9, 11, 13 —
  // instead of along the increment's grid; an off-list weight goes to the nearest bell that way.
  // A machine's own stack (#688) is walked the same way: 5, 11.3, 18.1.
  const owned = mode === 'reps' ? ownedWeightsFor(S, cfg) : null
  // From the weight on screen: a stored 44.996 lb steps as the 45 it shows.
  const stepLoad = (v: number | undefined, step: number, dir: number) => {
    const c = cleanNum(v, step)
    return owned ? stepOwned(owned, c, dir) : stepWeight(c, step, dir)
  }
  // The weight column says what a dumbbell weight means when the exercise has said (#474): one
  // bell or both together. A one-arm exercise holds one bell, so its plain heading is already true.
  const bells = !bw && bellsIn(cfg) === 2 ? meaning : 'as'
  const loadCol: NumCol = {
    f: 'w',
    step: loadStep,
    dec: true,
    hd: bw
      ? `Added (${S.unit})`
      : bells === 'each'
        ? `Each (${S.unit})`
        : bells === 'total'
          ? `Both (${S.unit})`
          : `Weight (${S.unit})`,
  }
  // The reps column is the total in every mode, unilateral included — the stepper walks in
  // twos there so the number you land on is one you can actually split evenly.
  const repCol: NumCol = { f: 'r', step: repStep(cfg), dec: false, hd: 'Reps' }
  // A carry or a sled (Reddit, #1011): the metres first, then the load, like a timed hold's seconds.
  const distance = mode === 'distance'
  const col1: NumCol = cardio
    ? { f: 'min', step: 1, dec: false, hd: 'Duration (min)' }
    : timed
      ? { f: 'sec', step: 5, dec: false, hd: 'Seconds' }
      : distance
        ? { f: 'm', step: 5, dec: false, hd: 'Metres' }
        : loadCol
  // Speed is stored in km/h and shown in the profile's unit (lib/speed.js): `view` turns the
  // stored number into the one on screen, `store` the one typed or stepped back into km/h.
  const speedUnit = speedUnitOf(S)
  // Logged by distance instead (#887, lib/distance.js): the distance in km or mi, and the speed
  // worked out from it and the minutes. The column's heading switches between the two.
  const distUnit = distUnitOf(S)
  const byDist = cardio && byDistance(S, entry.id)
  const col2: NumCol = byDist
    ? {
        f: 'km',
        step: distUnit === 'mi' ? 0.1 : 0.5,
        dec: true,
        hd: `Distance (${distLabel(distUnit)})`,
        get: (s: SetRow | null | undefined) => {
          const km = distanceKmOf(s)
          return km > 0 ? Math.round(km * 10000) / 10000 : Number(s?.km) === 0 ? 0 : undefined
        },
        view: (v: number) => toDist(v, distUnit),
        store: (v: number | null) => fromDist(v, distUnit),
      }
    : cardio
      ? {
          f: 'speed',
          step: 0.5,
          dec: true,
          hd: speedUnit === 'mph' ? 'Speed (mph)' : 'Speed (km/h)',
          view: (v: number) => toSpeed(v, speedUnit),
          store: (v: number | null) => fromSpeed(v, speedUnit),
        }
      : timed || distance
        ? loadCol
        : repCol
  const switchCardioBy = () =>
    update((st) => {
      st.cardioBy = withCardioBy(st.cardioBy, entry.id, byDist ? 'speed' : 'distance')
    })
  // Effort (RIR or RPE, whichever the profile logs) only makes sense for weighted rep sets,
  // not cardio/timed holds, and is opt-in since it adds a third stepper to every row. `opt`
  // because an unlogged effort is not the same as 0 — RIR 0 says the set went to failure.
  const kind = effortOf(S)
  const eff = kind === 'none' ? null : EFFORT[kind]
  // The effort column carries the scale key (`eff`) and its field name; unlike weight/reps it
  // is not a stepper — it opens a colour-coded picker (see effortCell). `f` is s.rir or s.rpe.
  // Cardio's third column is the treadmill's incline (lib/incline.js), on the exercises that have
  // one and on any whose rows already carry a grade. `opt` again: a cleared field is no incline,
  // and `store` keeps whatever is typed on the half percent between 0 and 40.
  // A bike, a rower or a cross trainer gets its resistance level there instead (cardioCol).
  const third = cardio ? cardioCol(ex, entry.sets) : null
  const inclineCol: NumCol | null =
    third === 'incline'
      ? { f: 'incline', step: INCLINE_STEP, dec: true, opt: true, hd: 'Incline (%)', store: clampIncline }
      : third === 'level'
        ? { f: 'level', step: 1, dec: false, opt: true, hd: 'Level', store: clampLevel }
        : null
  const col3: NumCol | EffortCol | null = cardio
    ? inclineCol
    : mode === 'reps' && eff && kind !== 'none'
      ? { f: eff.f, eff: kind, hd: eff.hd }
      : null
  // The effort column walks its own scale — see stepEffort. Weight and reps step up from 0
  // with no ceiling, as they always did.
  const bump = (s: SetRow, i: number, col: NumCol, dir: number) => {
    // Read the current value directly from the store rather than from the render-time snapshot.
    // In a superset both ExerciseBlock instances share the same store subscription, so when one
    // member's field changes the partner re-renders too, replacing the closure's `s` reference
    // with a fresh clone before the next tap fires. Reading from the store avoids that stale-
    // closure problem entirely and keeps every tap operating on the real current value.
    const fresh = liveRow(i)
    const cur = valueOf(col, fresh || s)
    if (mode === 'reps' && col.f === 'w') return onField(i, col.f, stepLoad(cur, col.step, dir))
    // The step is in the unit on screen: +0.5 mph, not +0.5 km/h shown as +0.31.
    const next = Math.max(0, Math.round(((viewOf(col, cur) || 0) + dir * col.step) * 100) / 100)
    onField(i, col.f, col.store ? col.store(next) : next)
  }
  // Uses the shared stepper markup so a set row picks up the same control styling
  // as every other +/- field in the app.
  // Which of the optional control groups this profile wants on screen (Settings → During a
  // workout → Workout controls). The lean default keeps the sets and one "more" button; each
  // switch brings one of the old always-visible button rows back.
  const wc = workoutControls(S)
  const cell = (s: SetRow, i: number, col: NumCol, cls: string) => (
    <div className={'stp ' + cls + (wc.steppers ? '' : ' plain')} role="group" aria-label={inSet(s, i, col.hd)}>
      {wc.steppers && (
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Decrease'))} onClick={() => bump(s, i, col, -1)}>
          <Icon name="minus" />
        </button>
      )}
      <span className="val">
        <NumberField
          decimal={col.dec}
          nullable={col.opt}
          value={viewOf(col, valueOf(col, s)) ?? ''}
          aria-label={inSet(s, i, col.hd)}
          onChange={(v: number | null) => onField(i, col.f, col.store ? col.store(v) : v)}
        />
      </span>
      {wc.steppers && (
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Increase'))} onClick={() => bump(s, i, col, 1)}>
          <Icon name="plus" />
        </button>
      )}
    </div>
  )
  // Plate loading, per set row (lib/plates.js): which plates make THIS row's weight, from the
  // plates you own. 'pairs' splits what is beyond the bar per side, 'single' is one stack (a
  // belt, a sled), 'none' shows nothing. A unilateral row logs each side's own weight; a bar is
  // the same bar for both legs, so the line uses the sides' weight while they agree (or only one
  // side has a number yet) and stays away once they differ. Only reps mode has a weight to load,
  // and a saved workout being corrected (#203) has nothing left to load, so its rows stay bare.
  // The rows and their drop-set sub-rows form one sequence in the order the bar sees them, keyed
  // `i` for a set and `i:dN` for its N-th drop; a rest-pause burst keeps the set's weight, so it
  // is not in the sequence.
  const plateLoading = mode === 'reps' && !editing
  const loadKind = plateLoading ? loadKindFor(S, cfg) : 'none'
  const base = baseWeightFor(S, entry.id)
  const loadSeq =
    loadKind === 'none'
      ? []
      : (() => {
          const inv = inventoryFor(S)
          const out: { key: string; load: RowLoad | null }[] = []
          entry.sets.forEach((s, i) => {
            let w = s.w
            if (perSide && isSideSet(s)) {
              const L = s.sides.L?.w || 0,
                R = s.sides.R?.w || 0
              if (L && R && L !== R) return
              w = L || R
            }
            out.push({ key: String(i), load: rowLoad(loadKind, w, base, inv) })
            dropsOf(s).forEach((d, di) => out.push({ key: i + ':d' + di, load: rowLoad(loadKind, d.w, base, inv) }))
          })
          return out
        })()
  // Only a bar is named as one: a plate-loaded machine set to per side with its own weight is
  // not a "Bar 50 lb".
  const loadSummary =
    loadKind === 'none'
      ? 'Off'
      : loadKind === 'single'
        ? 'Single stack'
        : !usesBar(ex)
          ? 'Per side'
          : base > 0
            ? `Bar ${fmtNum(base) + ' ' + S.unit}`
            : 'No bar'
  // The line under a set row (or a drop sub-row): shown on the first loaded row and whenever the
  // stack changes from the loaded row before it, so a run of equal weights shows its plates once.
  // What to strip and what to add rides along, except in the compact view.
  const loadLine = (key: string) => {
    if (!isOn(S, 'plates')) return null // Settings → Modules: Plates and warm-ups off
    const at = loadSeq.findIndex((x) => x.key === key)
    const L = loadSeq[at]?.load ?? null
    if (!L) return null
    let p = at - 1
    while (p >= 0 && !loadSeq[p]?.load) p--
    const prev = loadSeq[p]?.load ?? null
    if (prev && sameLoad(prev, L)) return null
    // "+" between plates: "45 + 5 per side" reads as a sum, a dot did not (Boris, 2026-09-13).
    // The first line names the bar it counts with (lib/plate-text.ts).
    const text = plateText(L, { unit: S.unit, base, first: !prev, bar: usesBar(ex) })
    const d = prev && !dense ? plateDelta(prev.plates, L.plates) : null
    const moves = d ? [...d.strip.map((w) => '−' + fmtPlate(w)), ...d.add.map((w) => '+' + fmtPlate(w))] : []
    return (
      <div className="plateline">
        <Icon name="plate" />
        <span>
          {text}
          {L.missing > 0 && (
            <>
              {' '}
              · <span className="short">{`${fmtPlate(L.missing) + ' ' + S.unit} short`}</span>
            </>
          )}
        </span>
        {moves.length > 0 && <span className="moves">{moves.join(' ')}</span>}
      </div>
    )
  }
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
  // Form videos are a module (Settings → Modules): off, nothing offers to film; filmed ones stay.
  const videosOn = isOn(S, 'videos')
  // Settings → Modules → Effort off: no cardio chip either (the set menu keeps its row).
  const effortOn = isOn(S, 'effort')
  const filmAt = videosOn ? filmTarget(entry) : -1
  const setTitle = (s: SetRow | undefined, i: number) =>
    isWarmupRow(s) ? 'Warm-up' : sideTagOf(s) ? `Set ${setNumOf(s, i)} (${sideTagOf(s)})` : `Set ${setNumOf(s, i)}`
  // A timed per-side hold is one set over two rows; its video sits on the first of them.
  const filmSet = (i: number) => {
    const at = setSpanAt(entry.sets, i)[0]
    filmSetSheet({ entry: entryIdx, set: at }, `Film ${setTitle(entry.sets[at], at)}`)
  }
  const openMore = () =>
    menuSheet({
      title: exerciseNameFor(ex),
      titleClass: exerciseNameClass(ex),
      sections: [
        {
          items: [
            {
              icon: 'note',
              label: entry.note ? 'Edit note' : 'Add note',
              sub: entry.note || undefined,
              onClick: () => exerciseNoteSheet(entryIdx),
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
              onClick: () => exerciseHistorySheet(entry.id),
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
                  onClick: () => barWeightSheet(entry.id, cfg),
                },
                { icon: 'info', label: 'How to do it', onClick: () => exerciseDetailSheet(ex) },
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
    })
  // The set number is the set's own menu: drop / burst / remove — three things that used to
  // sit as chips and an X on every single row.
  // A timed per-side exercise plans in L/R pairs (buildWorkSets, addSet below), so the two
  // halves of a pair read as one set number — "Set 1 — Left" then "Set 1 — Right" — rather than
  // counting every row and making the second half look like an extra set.
  const setNumOf = (_s: SetRow | undefined, i: number) => setNumberAt(entry.sets, i)
  const sideTagOf = (s: SetRow | undefined) => (s?.side === 'L' ? 'Left' : s?.side === 'R' ? 'Right' : null)
  // What a screen reader calls a row (P4): "Set 2", "Set 2 (Left)", and "Warm-up 1" for a warm-up,
  // whose number starts over, so it no longer shares "Set 1" with the first work set. Every
  // control in the row carries it (inSet), since each row has the same steppers and fields:
  // "Set 2: Weight (kg)", "Set 2: Reps: Increase". `side` names one half of an L/R stack.
  const setSay = (s: SetRow | undefined, i: number, side?: Side) => {
    const n = setNumOf(s, i),
      tag = side ? (side === 'L' ? 'Left' : 'Right') : sideTagOf(s)
    if (isWarmupRow(s)) return tag ? `Warm-up ${n}` + ' (' + tag + ')' : `Warm-up ${n}`
    return tag ? `Set ${n} (${tag})` : `Set ${n}`
  }
  // With several exercises on screen (a superset, the list views) every one of them has a
  // "Set 1", so there the exercise comes last in the name: "Set 1: Reps, Barbell Curl".
  // The same exercise twice in one session (squats, then back-off squats at the end): its place
  // in the session goes with the name, "5. Squat", as the routine editor does it.
  const several = !!(compact || listed)
  const exSay =
    (S.active?.entries ?? []).filter((x) => x.id === entry.id).length > 1
      ? `${entryIdx + 1}. ${exerciseNameText(ex)}`
      : exerciseNameText(ex)
  const inEx = (label: string) => (several ? label + ', ' + said(exSay) : label)
  const inSet = (s: SetRow | undefined, i: number, label: string, side?: Side) =>
    inEx(nameIn(setSay(s, i, side), label))
  // A drop or a burst under a row: "Set 2: Drop 1: Reps".
  const subSay = (s: SetRow | undefined, i: number, sub: string, label: string | null, side?: Side) =>
    inSet(s, i, label ? nameIn(sub, label) : sub, side)
  const doneSay = (s: SetRow | undefined, i: number, side?: Side) => {
    if (isWarmupRow(s)) return inSet(s, i, 'Done', side)
    const tag = side ? (side === 'L' ? 'Left' : 'Right') : sideTagOf(s)
    return inEx(tag ? `Set ${setNumOf(s, i)} (${tag}) done` : `Set ${setNumOf(s, i)} done`)
  }
  // What a set rests without a rest of its own, as the flow works it out (restSecFor,
  // warmupRestSecFor), so the set menu can name it.
  const setRestDefault = (i: number) => {
    const all = S.active?.entries || []
    const unit = supersetUnits(all).find((u) => u.includes(entryIdx)) || [entryIdx]
    const work = restSecFor(all, unit, S.restSec, { idx: entryIdx, sec: pyramidRestFor(entry.target, entry.sets, i) })
    return warmupRestSecFor(entry, i, work, S.warmupRestSec)
  }
  const openSetRest = (i: number) => {
    const start = setSpanAt(entry.sets, i)[0]
    const own = ownSetRest(entry.sets[start])
    const dflt = `Default (${fmtRest(setRestDefault(start))})`
    menuSheet({
      title: 'Rest after this set',
      items: [
        { icon: 'timer', label: dflt, on: own == null, onClick: setRestAt(start, null) },
        { icon: 'pause', label: 'No timer', on: own === 0, onClick: setRestAt(start, 0) },
        {
          icon: 'clock',
          label: 'Pick a time',
          on: (own ?? 0) > 0,
          onClick: () => {
            const save = (sec: number) => setRestAt(start, sec > 0 ? sec : 0)()
            durationSheet({
              title: 'Rest after this set',
              value: own != null && own > 0 ? own : setRestDefault(start),
              max: REST_MAX,
              off: 'No timer',
              onDone: save,
            })
          },
        },
      ],
    })
  }
  // The colour tags to pick from: each with its shape and name, the one on the set ticked.
  const tagSheet = (i: number, title: string) => {
    const cur = setTagOf(entry.sets[i])?.id || null
    menuSheet({
      title: 'Colour tag',
      subtitle: title,
      sections: [
        {
          items: [
            ...SET_TAGS.map((tag) => ({
              lead: (
                <span className="settag big" style={{ '--tag': tag.color }}>
                  {tag.shape}
                </span>
              ),
              label: setTagName(tag.id),
              on: cur === tag.id,
              onClick: () => mutSet(i, (row) => withSetTag(row, tag.id)),
            })),
            cur && { icon: 'xmark', label: 'No tag', onClick: () => mutSet(i, (row) => withSetTag(row, null)) },
          ].filter(Boolean),
        },
      ],
    })
  }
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
    menuSheet({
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
                onClick: () => effortPickerSheet('rpe', s.rpe ?? null, (nv) => onField(i, 'rpe', nv), { cardio: true }),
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
              onClick: () => setNoteSheet(entryIdx, spanStart, warm ? 'Warm-up' : `Set ${setNumOf(s, i)}`),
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
                      tempoSheet({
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
  // The effort cell is a single button, not a stepper: it shows the rating in the profile's
  // scale, tinted by how close to failure it was, and opens the picker on tap — to set a
  // rating or change one. rirOf-via-effortColor keeps the colour identical whether the value
  // is logged as RIR or RPE. With the +/- buttons switched off (Workout controls) a logged
  // rating is just the tinted value, which still opens the picker.
  const effortCell = (s: SetRow, i: number, col: EffortCol) => {
    const v = s[col.f] ?? null
    const rir = col.eff === 'rpe' ? (v == null ? null : 10 - v) : v
    const color = effortColor(rir)
    // Logging an effort concludes the set (issue #64): once you rate how a set felt, it is done —
    // so picking a value also ticks the set and starts the rest timer, sparing the redundant
    // second confirmation. Clearing a rating (null) never un-ticks: ending a set stays a manual
    // undo via the checkmark. Reads `done` live from the store, since a superset re-render can
    // stale the closure's `s`, and only ticks a set that is not already done.
    const pickEffort = (nv: number | null) => {
      onField(i, col.f, nv)
      if (nv == null) return
      const fresh = useStore.getState().S.active?.entries[entryIdx]?.sets?.[i]
      if (fresh && !fresh.done) onToggle(i)
    }
    const open = () => effortPickerSheet(col.eff, v, pickEffort)
    if (v == null)
      return (
        <button className="effcell is-empty" aria-label={inSet(s, i, col.hd)} onClick={open}>
          {col.hd}
        </button>
      )
    const step = (dir: number) => onField(i, col.f, stepEffort(col.eff, v, dir))
    return (
      <div
        className={'stp effcell-stp' + (wc.steppers ? '' : ' plain')}
        style={
          color
            ? { color, borderColor: color, background: `color-mix(in srgb, ${color} 20%, var(--surface-2))` }
            : undefined
        }
      >
        {wc.steppers && (
          <button aria-label={inSet(s, i, nameIn(col.hd, 'Decrease'))} onClick={() => step(-1)}>
            <Icon name="minus" />
          </button>
        )}
        <button className="val" aria-label={inSet(s, i, col.hd)} onClick={open}>
          {fmtNum(v)}
        </button>
        {wc.steppers && (
          <button aria-label={inSet(s, i, nameIn(col.hd, 'Increase'))} onClick={() => step(1)}>
            <Icon name="plus" />
          </button>
        )}
      </div>
    )
  }
  // Per-side versions of the weight/reps stepper and the effort picker. Same markup and stepping
  // rules as the row-level `cell`/`effortCell`, but bound to one side of a unilateral row and
  // routed through setSide so the aggregate stays correct. Reads the live side value from the
  // store for the same stale-closure reason `bump` does.
  const sideBump = (i: number, side: Side, col: NumCol, dir: number) => {
    const fresh = liveRow(i)?.sides?.[side]
    const cur = fresh ? sideNum(fresh, col.f) : 0
    if (col.f === 'w') return setSide(i, side, col.f, stepLoad(cur, col.step, dir))
    // Reps step by one per side: repCol's step of two keeps the *combined* total evenly
    // splittable, but here each side is logged directly, so one tap is one rep.
    const step = col.f === 'r' ? 1 : col.step
    setSide(i, side, col.f, Math.max(0, Math.round(((cur || 0) + dir * step) * 100) / 100))
  }
  const sideCell = (s: SetRow, sd: SetSide, i: number, side: Side, col: NumCol, cls: string) => (
    <div className={'stp ' + cls + (wc.steppers ? '' : ' plain')} role="group" aria-label={inSet(s, i, col.hd, side)}>
      {wc.steppers && (
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Decrease'), side)} onClick={() => sideBump(i, side, col, -1)}>
          <Icon name="minus" />
        </button>
      )}
      <span className="val">
        <NumberField
          decimal={col.dec}
          value={sideNum(sd, col.f) ?? ''}
          aria-label={inSet(s, i, col.hd, side)}
          onChange={(v: number) => setSide(i, side, col.f, v)}
        />
      </span>
      {wc.steppers && (
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Increase'), side)} onClick={() => sideBump(i, side, col, 1)}>
          <Icon name="plus" />
        </button>
      )}
    </div>
  )
  const sideEffortCell = (s: SetRow, sd: SetSide, i: number, side: Side, col: EffortCol) => {
    const v = sd[col.f] ?? null
    const rir = col.eff === 'rpe' ? (v == null ? null : 10 - v) : v
    const color = effortColor(rir)
    const open = () =>
      effortPickerSheet(col.eff, v, (nv: number | null) => {
        setSide(i, side, col.f, nv)
        const fresh = useStore.getState().S.active?.entries[entryIdx]?.sets?.[i]?.sides?.[side]
        if (nv != null && fresh && !fresh.done) onToggleSide(i, side)
      })
    if (v == null)
      return (
        <button className="effcell is-empty" aria-label={inSet(s, i, col.hd, side)} onClick={open}>
          {col.hd}
        </button>
      )
    const step = (dir: number) => setSide(i, side, col.f, stepEffort(col.eff, v, dir))
    return (
      <div
        className={'stp effcell-stp' + (wc.steppers ? '' : ' plain')}
        style={
          color
            ? { color, borderColor: color, background: `color-mix(in srgb, ${color} 20%, var(--surface-2))` }
            : undefined
        }
      >
        {wc.steppers && (
          <button aria-label={inSet(s, i, nameIn(col.hd, 'Decrease'), side)} onClick={() => step(-1)}>
            <Icon name="minus" />
          </button>
        )}
        <button className="val" aria-label={inSet(s, i, col.hd, side)} onClick={open}>
          {fmtNum(v)}
        </button>
        {wc.steppers && (
          <button aria-label={inSet(s, i, nameIn(col.hd, 'Increase'), side)} onClick={() => step(1)}>
            <Icon name="plus" />
          </button>
        )}
      </div>
    )
  }
  // One side's row: the L or R badge, then the same weight/reps/effort controls as a straight
  // row but bound to that side, and the side's own done tick.
  const sideRow = (
    s: SetRow,
    i: number,
    side: Side,
    col1: NumCol,
    col2: NumCol | null,
    col3: NumCol | EffortCol | null,
  ) => {
    const sd: SetSide = (s.sides && s.sides[side]) || { w: 0, r: 0, done: false }
    return (
      <div className={'setrow side' + (sd.done ? ' done' : '') + (col3 ? ' eff3' : '')}>
        <span className="sidetag" aria-hidden="true">
          {side === 'L' ? 'L' : 'R'}
        </span>
        {sideCell(s, sd, i, side, col1, 'w')}
        {col2 && sideCell(s, sd, i, side, col2, 'r')}
        {col3 && 'eff' in col3 && sideEffortCell(s, sd, i, side, col3)}
        <Check checked={!!sd.done} label={doneSay(s, i, side)} onChange={() => onToggleSide(i, side)} />
      </div>
    )
  }
  // A side's own drop-set/rest-pause sub-rows (issue #60): the intensifier is logged per limb, so
  // the drops and bursts hang under that side's row, each editable, exactly like a straight set's
  // do under its row. Reads the side object, not the aggregate.
  const sideExtras = (s: SetRow, i: number, side: Side) => {
    const sd: SetSide = (s.sides && s.sides[side]) || {}
    return (
      <>
        {dropsOf(sd).map((d, di) => (
          <div className={'subrow' + (sd.done ? ' done' : '')} key={'d' + di}>
            <span className="subn">{`Drop ${di + 1}`}</span>
            {miniStepper(
              d.w,
              loadStep,
              true,
              (v) => setDropField(i, di, 'w', v, side),
              true,
              (x) => subSay(s, i, `Drop ${di + 1}`, nameIn(col1.hd, x), side),
            )}
            {miniStepper(
              d.r,
              1,
              false,
              (v) => setDropField(i, di, 'r', v, side),
              false,
              (x) => subSay(s, i, `Drop ${di + 1}`, nameIn(col2?.hd, x), side),
            )}
            <button
              className="iconbtn"
              aria-label={subSay(s, i, `Drop ${di + 1}`, 'Remove', side)}
              onClick={() => removeDrop(i, di)}
            >
              <Icon name="xmark" />
            </button>
          </div>
        ))}
        {clustersOf(sd).map((c, ci) => (
          <div className={'subrow' + (sd.done ? ' done' : '')} key={'c' + ci}>
            <span className="subn">{isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`}</span>
            {miniStepper(
              c.r,
              1,
              false,
              (v) => setClusterField(i, ci, v, side),
              false,
              (x) =>
                subSay(s, i, isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`, nameIn(col2?.hd, x), side),
            )}
            <span className="dim small">{c.restSec}s</span>
            <button
              className="iconbtn"
              aria-label={subSay(s, i, isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`, 'Remove', side)}
              onClick={() => removeCluster(i, ci)}
            >
              <Icon name="xmark" />
            </button>
          </div>
        ))}
      </>
    )
  }
  // A smaller stepper for a drop's weight/reps or a burst's reps — editing what the plan (or a
  // live "+ Drop"/"+ Burst" tap) already put on the row, not typing into a fresh field.
  // `say(what)` names it for a screen reader: say() is "Set 2: Drop 1: Reps", say('Decrease')
  // "Set 2: Drop 1: Reps: Decrease", with the exercise after it where several are on screen (P4).
  const miniStepper = (
    value: number | undefined,
    step: number,
    dec: boolean,
    onChange: (v: number) => void,
    snapWeightStep = false,
    say: (x?: string) => string | undefined = (x) => x,
  ) => (
    <div className="stp mini" role="group" aria-label={say() || undefined}>
      <button
        aria-label={say('Decrease')}
        onClick={() =>
          onChange(
            snapWeightStep ? stepLoad(value, step, -1) : Math.max(0, Math.round(((value || 0) - step) * 100) / 100),
          )
        }
      >
        <Icon name="minus" />
      </button>
      <span className="val">
        <NumberField decimal={dec} value={value ?? ''} onChange={onChange} aria-label={say() || undefined} />
      </span>
      <button
        aria-label={say('Increase')}
        onClick={() =>
          onChange(
            snapWeightStep ? stepLoad(value, step, 1) : Math.max(0, Math.round(((value || 0) + step) * 100) / 100),
          )
        }
      >
        <Icon name="plus" />
      </button>
    </div>
  )
  // A plain set row (anything but a reps L/R stack). Its own function since a timed per-side
  // hold draws two of them, L then R, inside one swipe so the pair slides as the one set it is.
  // A set taken to failure wears a small "F" on its number, the button every row's menu opens
  // from. The button's own label speaks for it, so a screen reader hears it with the set number.
  const failMark = (s: SetRow) =>
    isFailureSet(s) ? (
      <span className="failmark" aria-hidden="true">
        F
      </span>
    ) : null
  // The set's colour tag: its shape in its colour, beside the number; said with the number.
  const tagMark = (s: SetRow) => {
    const tag = setTagOf(s)
    return tag ? (
      <span className="settag" style={{ '--tag': tag.color }} aria-hidden="true">
        {tag.shape}
      </span>
    ) : null
  }
  const failSay = (s: SetRow, label: string) => {
    const tag = setTagOf(s)
    const l = isFailureSet(s) ? label + ', ' + 'Taken to failure' : label
    return tag ? l + ', ' + setTagName(tag.id) : l
  }
  const plainRow = (s: SetRow, i: number) => (
    <div
      ref={(el) => onSetRowRef?.(i, el)}
      data-tour="set"
      className={'setrow' + (s.done ? ' done' : '') + (col3 ? ' eff3' : '') + (timed ? ' timed' : '')}
    >
      <button
        type="button"
        className="n"
        aria-label={inEx(trendSay(i, failSay(s, setSay(s, i))))}
        aria-describedby={optsId}
        title="More"
        onClick={() => openSetMenu(s, i)}
      >
        {setNumOf(s, i)}
        {failMark(s)}
        {tagMark(s)}
        {trendMark(i)}
      </button>
      {/* Both words sit in the pill's one grid cell (::before/::after, hidden), so Left and
          Right are as wide as the longer of the two in every language and the inputs
          after them line up (#322). */}
      {sideTagOf(s) && (
        <span className="tag acc nocap sidepill" data-l="Left" data-r="Right">
          <span>{sideTagOf(s)}</span>
        </span>
      )}
      {cell(s, i, col1, 'w')}
      {col2 && cell(s, i, col2, col2.dec ? 'r dec' : 'r')}
      {col3 && ('eff' in col3 ? effortCell(s, i, col3) : cell(s, i, col3, 'r inc'))}
      {/* A timed set is started, not typed: the timer counts the hold down and checks the
          set off itself. The checkbox stays for anyone who timed it on their own watch. */}
      {timed && !editing && (
        <button
          className="setgo"
          aria-label={inSet(s, i, 'Start set')}
          disabled={s.done || !!working}
          onClick={() => onStartTimed(i)}
        >
          <Icon name="play" />
        </button>
      )}
      <Check checked={s.done} tour="tick" label={doneSay(s, i)} onChange={() => onToggle(i)} />
    </div>
  )
  // Swipe on sets (v1.3.11, Settings → Workout): a set row swiped toward the start of the line is
  // removed with an Undo, toward the end copied below itself. Off, the row is the plain row it
  // was, and the Cards swipe works from it again. The row closes whenever its exercise's rows
  // change, the row is ticked, or a rest or hold starts: rows are keyed by index, so an open row
  // could otherwise end up showing another set.
  const swipeOn = !!wc.swipeSets
  const dismissHint = () => {
    if (useUI.getState().swipeHint) setUI({ swipeHint: null })
  }
  const swipeRow = (s: SetRow, i: number, row: ReactNode) => {
    if (!swipeOn) return row
    // A timed per-side pair comes here once, at its L row, and stands for both rows.
    const [from, count] = setSpanAt(entry.sets, i)
    const mine = (j: number | null | undefined) => j != null && j >= from && j < from + count
    return (
      <SwipeRow
        data-tour="swipe"
        canDelete={editing || entry.sets.length > count}
        deleteName={inSet(s, i, 'Delete')}
        copyName={inSet(s, i, 'Copy set')}
        onDelete={() => onRemoveSetAt(i)}
        onCopy={() => onCopySetAt(i)}
        onBlocked={() => useUI.getState().toast('Keep at least one set, champ')}
        onStart={dismissHint}
        closeKey={[
          entry.sets.length,
          s.done ? 1 : 0,
          count === 2 && entry.sets[from + 1]?.done ? 1 : 0,
          s.sides?.L?.done ? 1 : 0,
          s.sides?.R?.done ? 1 : 0,
          restEnds || 0,
          working?.endsAt || 0,
          S.active?.cur,
        ].join('|')}
        flash={setFlash && mine(setFlash.i) ? setFlash.id : 0}
        peek={swipeHint && mine(swipeHint.i) ? swipeHint.id : 0}
      >
        {row}
      </SwipeRow>
    )
  }
  // The slot's own note: YouTube links in it show as cards under the animation.
  const targetNotes = entry.target?.note
  return (
    <>
      {/* Animations set to Small: a thumbnail beside the name instead of a strip above it, so the
        first set is on screen without scrolling; a tap brings the full animation back. */}
      {!dense && !thumb && (
        <Media ex={ex} notes={targetNotes} key={entry.id} compact={compact} minimizable sayAs={exSay} />
      )}
      <div className="row between exhd" style={{ marginBottom: 8 }}>
        {thumb && (
          <WorkoutThumb
            ex={ex}
            dense={dense}
            sayAs={exSay}
            onExpand={
              dense
                ? () => exerciseDetailSheet(ex)
                : () =>
                    update((s) => {
                      s.gifSize = 'full'
                    })
            }
          />
        )}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: compact || dense ? 'var(--fs-body)' : 'var(--fs-title3)',
            fontWeight: 600,
            letterSpacing: '-.02em',
            lineHeight: 1.2,
          }}
          className={exerciseNameClass(ex)}
        >
          {exerciseNameFor(ex)}
        </div>
        <div className="row" style={{ gap: 2, flex: 'none' }}>
          {entry.note && (
            <button
              className="iconbtn"
              aria-label={inEx('Note')}
              title="Note"
              style={{ color: 'var(--acc-ink)' }}
              onClick={() => exerciseNoteSheet(entryIdx)}
            >
              <Icon name="note" />
            </button>
          )}
          <button className="iconbtn" aria-label={inEx('More')} title="More" onClick={openMore}>
            <Icon name="more" />
          </button>
        </div>
      </div>
      {/* Kept out of progression: by hand for this session (the ⋯ menu, with its undo right here),
        or by a deload or rehab routine, which owns that choice and offers no undo. On in every
        view, compact included: it changes what the next session is built from. */}
      {entry.noProg === true && (
        <div className={'noprog ' + stylex.props(componentStyles.noprog).className}>
          <Icon name="chartLineSlash" />
          <span>Not counted for progression</span>
          {onNoProg && (
            <button type="button" className="chip" onClick={() => onNoProg(false)}>
              Undo
            </button>
          )}
        </div>
      )}
      {/* compact view keeps the plan line: it is what the rows are measured against */}
      {dense && (
        <AutoRunRow show={timed && !editing} target={entry.target}>
          {planLine}
        </AutoRunRow>
      )}
      {wc.pairButtons && !compact && !dense && (onPairPrev || onPairNext) && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          {onPairPrev && (
            <Button
              size="xs"
              variant="tinted"
              icon="link"
              title="Make superset with previous"
              aria-label={several ? inEx('Make superset with previous') : undefined}
              onClick={onPairPrev}
            >
              Make superset with previous
            </Button>
          )}
          {onPairNext && (
            <Button
              size="xs"
              variant="tinted"
              icon="link"
              title="Make superset with next"
              aria-label={several ? inEx('Make superset with next') : undefined}
              onClick={onPairNext}
            >
              Make superset with next
            </Button>
          )}
        </div>
      )}
      {/* compact view drops everything from here to the sets card — it is all still on the ⋯ menu
        (note, details, history, bar weight, progression) or is display-only (tags, "last time"). */}
      {!dense && (
        <>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {cardio && (
              <span className="tag acc">
                <Icon name="figureRun" />
                Cardio
              </span>
            )}
            {/* A unilateral exercise is logged per side directly (the L/R rows below for reps, a
          "Left"/"Right" tag on each doubled row for a timed hold), so the old "{n} per side"
          chip — which halved the combined total for display — is gone: the split is no longer
          derived, it is what you enter. The tag only flags that this is per-side. */}
            {!cardio && isPerSide(cfg) && (
              <span className="tag acc nocap">
                <Icon name="sides" />
                Per side
              </span>
            )}
            {/* Tempo (#572): the next set's, which is the exercise's unless that set has its own. */}
            {tempoNow && <TempoTag tempo={tempoNow} onClick={openTempoGuide} />}
            {(ex.tg || ex.bp) && <span className="tag">{(ex.tg && MUSCLE_NAME[ex.tg]) || ex.tg || ex.bp}</span>}
            {ex.eq && <span className="tag">{ex.eq}</span>}
            {best > 0 && <span className="tag nocap">Best: {fmtWeight(best, String(S.unit))}</span>}
            {splitTag && (
              <span className="tag nocap">
                <Icon name="mapPin" />
                {splitTag}
              </span>
            )}
          </div>
          {/* Three notes can apply to one exercise and they are not interchangeable, so each keeps its
        own line and its own icon: the plan's instruction (cfg.note, from the routine), the
        standing fact about the movement (exNotes), and the message you pinned to yourself last
        session. Today's own note is edited through the button in the header and shown last. */}
          {cfg.note && <div className="exnote">{cfg.note}</div>}
          {standingNote && (
            <div className="exnote">
              <Icon name="info" style={{ fontSize: 'var(--fs-footnote)', marginInlineEnd: 5, verticalAlign: '-2px' }} />
              {standingNote}
            </div>
          )}
          {gymNote && (
            <div className="exnote gym-pin" title={`Pinned at ${gymNote.gym.name || 'My gym'}`}>
              <Icon
                name="mapPin"
                style={{ fontSize: 'var(--fs-footnote)', marginInlineEnd: 5, verticalAlign: '-2px' }}
              />
              {gymNote.text}
            </div>
          )}
          {pinnedNote && (
            <div className="exnote" style={{ color: 'var(--yellow)' }}>
              <Icon name="pin" style={{ fontSize: 'var(--fs-footnote)', marginInlineEnd: 5, verticalAlign: '-2px' }} />
              {`From ${fmtDate(pinnedNote.d, true)}:`} {pinnedNote.note}
            </div>
          )}
          {entry.note && <div className="exnote">{entry.note}</div>}
          {/* Rows set for this one workout by a coach or planner (#972, lib/session-targets.js). */}
          {entry.sessionTarget && (
            <div className="exnote" style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
              <Icon
                name="calendar"
                style={{ fontSize: 'var(--fs-footnote)', flex: 'none', transform: 'translateY(1px)' }}
              />
              <span>
                {entry.sessionTarget.by
                  ? `Today’s rows come from ${entry.sessionTarget.by}. Your routine stays as it is.`
                  : 'Today’s rows were planned for this day. Your routine stays as it is.'}
              </span>
            </div>
          )}
          <AutoRunRow show={timed && !editing} target={entry.target}>
            {planLine}
          </AutoRunRow>
          {refLine}
          {guidance && plan && onProgressionSettings && (
            <button
              type="button"
              className={'progline' + (plan.kind === 'deload' ? ' warn' : '')}
              aria-label={inEx('Open exercise settings')}
              onClick={onProgressionSettings}
            >
              <Icon
                name={
                  plan.kind === 'up'
                    ? 'arrowUp'
                    : plan.kind === 'deload' || plan.prog?.deload
                      ? 'arrowDown'
                      : plan.kind === 'programme'
                        ? 'calendar'
                        : 'lightbulb'
                }
              />
              <span>
                <strong>{guidance.policyLabel}</strong> · {whyText(guidance.why)}
                {guidance.prog?.rpe != null && (
                  <> · {`aim for ${((r) => `${r.k} ${fmtNum(r.v)}`)(rpeAs(guidance.prog.rpe, effortOf(S)))}`}</>
                )}
              </span>
            </button>
          )}
          {/* The skill ladder (lib/ladders.js): the next rung, and one tap to put it in the routine. */}
          {plan?.kind === 'ladder' && plan.next && EXIDX[plan.next] && <LadderNext entry={entry} next={plan.next} />}
        </>
      )}
      <div className="card" style={{ marginTop: 12, marginBottom: 0 }}>
        {/* the header carries the same eff3/timed sizing as the rows, or the labels drift off their
          columns; over L/R rows it also has to skip the side badge that sits in front of the weight cell */}
        <div
          className={
            'sethead' +
            (col3 ? ' eff3' : '') +
            (timed ? ' timed' : '') +
            (perSide ? ' per-side' : '') +
            (wc.steppers ? '' : ' plain')
          }
        >
          <span className="n-sp" />
          <span className="w-sp">{col1.hd}</span>
          {col2 && (
            <span className={col2.dec ? 'r-sp dec' : 'r-sp'}>
              {cardio && !editing ? (
                <button
                  type="button"
                  className="hd-swap"
                  onClick={switchCardioBy}
                  aria-label={byDist ? 'Log speed instead' : 'Log distance instead'}
                  title={byDist ? 'Log speed instead' : 'Log distance instead'}
                >
                  {col2.hd}
                  <Icon name="swap" />
                </button>
              ) : (
                col2.hd
              )}
            </span>
          )}
          {col3 && <span className={'eff' in col3 ? 'eff-sp' : 'r-sp inc-sp'}>{col3.hd}</span>}
          {timed && <span className="ck-sp" />}
          <span className="ck-sp" />
        </div>
        <span id={optsId} className="vh">
          Options: copy, remove
        </span>
        {entry.sets.map((s, i) => {
          const warm = isWarmupRow(s)
          const warmBefore = i > 0 && isWarmupRow(entry.sets[i - 1])
          const isFirstWarmup = warm && !warmBefore
          // Numbering restarts per phase: with two warm-ups the first work set reads 1, not 3.
          const phaseNum = entry.sets.slice(0, i + 1).filter((x) => isWarmupRow(x) === warm).length
          // A timed per-side hold is an L row and an R row that delete and copy as one set, so they
          // also swipe as one: the L row's turn draws both, the R row's draws neither.
          const [spanStart, spanCount] = setSpanAt(entry.sets, i)
          const pairHead = spanCount === 2 && spanStart === i
          const pairTail = spanCount === 2 && spanStart !== i
          const video = setVideoOf(s)
          return (
            <div key={i}>
              {isFirstWarmup && <div className={'setph ' + stylex.props(styles.setph).className}>Warm-up</div>}
              {!warm && warmBefore && <div className={'setsep ' + stylex.props(styles.setsep).className} />}
              {/* A pyramid's Max set: the reps are what you managed, not a number to hit. */}
              {/* With the record to beat at this set's weight or heavier, from before this session. */}
              {!warm && s.max && (
                <div className={'setph ' + stylex.props(styles.setph).className}>
                  Max: as many reps as you can
                  {(() => {
                    const rec = maxRecordAt(H.workouts, entry.id, s.w)
                    if (!rec) return null
                    return (
                      ' · ' +
                      (rec.w > 0
                        ? rec.r === 1
                          ? `Record: ${rec.r} rep at ${fmtNum(rec.w) + ' ' + S.unit}`
                          : `Record: ${rec.r} reps at ${fmtNum(rec.w) + ' ' + S.unit}`
                        : rec.r === 1
                          ? `Record: ${rec.r} rep`
                          : `Record: ${rec.r} reps`)
                    )
                  })()}
                </div>
              )}
              {!pairTail &&
                swipeRow(
                  s,
                  i,
                  perSide && isSideSet(s) ? (
                    // Unilateral set: the number sits beside a two-row L/R stack, each side logged and
                    // ticked on its own (issue #60). Warm-ups split the same way as the work sets they
                    // ramp toward, so a warm-up side set shows L/R too (#388).
                    <div ref={(el) => onSetRowRef?.(i, el)} className={'setrow-side' + (s.done ? ' done' : '')}>
                      <button
                        type="button"
                        className="n"
                        aria-label={inEx(trendSay(i, failSay(s, warm ? `Warm-up ${phaseNum}` : `Set ${phaseNum}`)))}
                        aria-describedby={optsId}
                        title="More"
                        onClick={() => openSetMenu(s, i)}
                      >
                        {phaseNum}
                        {failMark(s)}
                        {tagMark(s)}
                        {trendMark(i)}
                      </button>
                      <div className="side-rows">
                        {sideRow(s, i, 'L', col1, col2, col3)}
                        {sideExtras(s, i, 'L')}
                        {sideRow(s, i, 'R', col1, col2, col3)}
                        {sideExtras(s, i, 'R')}
                      </div>
                    </div>
                  ) : pairHead ? (
                    <>
                      {plainRow(s, i)}
                      {plainRow(entry.sets[i + 1] ?? {}, i + 1)}
                    </>
                  ) : (
                    plainRow(s, i)
                  ),
                )}
              {/* Cardio's "how hard it felt", on the row instead of only in the set menu (Q5). Its own
              line under the inputs, so a narrow phone keeps all three columns. */}
              {!pairTail && cardio && effortOn && !isWarmupRow(s) && (
                <div className={'cardio-eff-line ' + stylex.props(styles.cardioEffLine).className}>
                  <CardioEffortChip
                    value={s.rpe ?? null}
                    onOpen={() =>
                      effortPickerSheet('rpe', s.rpe ?? null, (nv) => onField(i, 'rpe', nv), { cardio: true })
                    }
                  />
                </div>
              )}
              {swipeHint && swipeHint.i === i && swipeOn && (
                <div className={'swhint ' + stylex.props(componentStyles.swhint).className}>
                  <button type="button" onClick={() => setUI({ swipeHint: null })}>
                    <Icon name="swap" />
                    <span>Psst: swipe a set. Left deletes, right copies.</span>
                    <Icon name="xmark" />
                  </button>
                </div>
              )}
              {loadLine(String(i))}
              {/* The bands this set is done with (lib/bands.js, Reddit): "15 × Red + Yellow". */}
              {/* Per-side sets too (beta 11-08): one band choice for the pair, both sides use it. */}
              {!pairTail && bandsHere && (
                <BandChips
                  value={setBandsOf(s)}
                  label={`Bands for set ${setNumOf(s, i)}`}
                  onToggle={(id) => mutSet(i, (row) => toggleSetBand(row, id) ?? row)}
                />
              )}
              {/* The trophy a set earned, and how close the next one is (lib/set-records.js), under its plates. */}
              {!pairTail && recordLine(i)}
              {/* The set's own note (lib/set-notes.ts): a quiet line under the row, a tap edits it. */}
              {!pairTail && setNoteOf(s) && (
                <button
                  type="button"
                  className={'setnote-line ' + stylex.props(componentStyles.setnoteLine).className}
                  aria-label={'Edit note' + ': ' + setNoteOf(s)}
                  onClick={() => setNoteSheet(entryIdx, i, isWarmupRow(s) ? 'Warm-up' : `Set ${setNumOf(s, i)}`)}
                >
                  <Icon name="note" />
                  <span>{setNoteOf(s)}</span>
                </button>
              )}
              {/* The set's own form video: a badge, and the player right under the row on a tap. */}
              {!pairTail && video && (
                <>
                  {videosOn && (
                    <SetVideoBadge
                      m={video}
                      open={videoAt === i}
                      onToggle={() => setVideoAt(videoAt === i ? null : i)}
                    />
                  )}
                  {videosOn && videoAt === i && (
                    <ActiveSetVideo
                      m={video}
                      at={{ entry: entryIdx, set: i }}
                      label={setTitle(s, i)}
                      refilmTitle={`Film ${setTitle(s, i)}`}
                    />
                  )}
                </>
              )}
              {/* Drop-sets and rest-pause bursts extend this same row — no long rest, no new set.
              A planned exercise arrives with these already filled in (applyIntensifierPlan);
              every value here is just as editable as the main row's own weight/reps. */}
              {!warm && mode === 'reps' && (
                <>
                  {dropsOf(s)
                    .map((d, di) => (
                      <div className={'subrow' + (s.done ? ' done' : '')} key={'d' + di}>
                        <span className="subn">{`Drop ${di + 1}`}</span>
                        {miniStepper(
                          d.w,
                          loadStep,
                          true,
                          (v) => setDropField(i, di, 'w', v),
                          true,
                          (x) => subSay(s, i, `Drop ${di + 1}`, nameIn(col1.hd, x)),
                        )}
                        {miniStepper(
                          d.r,
                          1,
                          false,
                          (v) => setDropField(i, di, 'r', v),
                          false,
                          (x) => subSay(s, i, `Drop ${di + 1}`, nameIn(col2?.hd, x)),
                        )}
                        <button
                          className="iconbtn"
                          aria-label={subSay(s, i, `Drop ${di + 1}`, 'Remove')}
                          onClick={() => removeDrop(i, di)}
                        >
                          <Icon name="xmark" />
                        </button>
                      </div>
                    ))
                    .flatMap((el, di) => [el, <Fragment key={'dl' + di}>{loadLine(i + ':d' + di)}</Fragment>])}
                  {clustersOf(s).map((c, ci) => (
                    <div className={'subrow' + (s.done ? ' done' : '')} key={'c' + ci}>
                      <span className="subn">{isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`}</span>
                      {miniStepper(
                        c.r,
                        1,
                        false,
                        (v) => setClusterField(i, ci, v),
                        false,
                        (x) =>
                          subSay(s, i, isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`, nameIn(col2?.hd, x)),
                      )}
                      <span className="dim small">{c.restSec}s</span>
                      <button
                        className="iconbtn"
                        aria-label={subSay(s, i, isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`, 'Remove')}
                        onClick={() => removeCluster(i, ci)}
                      >
                        <Icon name="xmark" />
                      </button>
                    </div>
                  ))}
                  {wc.setShortcuts && (
                    <div className={'setextra ' + stylex.props(componentStyles.setextra).className}>
                      {!isRestPauseSet(s) && (
                        <button className="chip add" aria-label={inSet(s, i, '+ Drop')} onClick={() => addDropRow(i)}>
                          <Icon name="arrowDown" />+ Drop
                        </button>
                      )}
                      {!isDropSet(s) && (
                        <button
                          className="chip add"
                          aria-label={inSet(s, i, isClusterSet(s) ? '+ Mini-set' : '+ Burst')}
                          onClick={() => addBurstRow(i)}
                        >
                          <Icon name="bolt" />
                          {isClusterSet(s) ? '+ Mini-set' : '+ Burst'}
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )
        })}
        <div style={{ height: 8 }} />
        {wc.setShortcuts ? (
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <Button
              className={'wk-add ' + stylex.props(styles.wkAdd).className}
              size="sm"
              icon="sunrise"
              aria-label={several ? inEx('Add warm-up set') : undefined}
              onClick={onAddWarmup}
            >
              Add warm-up set
            </Button>
            <Button
              className={'wk-add ' + stylex.props(styles.wkAdd).className}
              size="sm"
              icon="minus"
              aria-label={several ? inEx('Remove set') : undefined}
              disabled={entry.sets.length <= setSpanAt(entry.sets, entry.sets.length - 1)[1]}
              onClick={onRemoveSet}
            >
              Remove set
            </Button>
            <Button
              className={'wk-add ' + stylex.props(styles.wkAdd).className}
              size="sm"
              icon="plus"
              aria-label={several ? inEx('Add set') : undefined}
              onClick={onAddSet}
            >
              Add set
            </Button>
          </div>
        ) : (
          <Button
            className={'wk-add ' + stylex.props(styles.wkAdd).className}
            size="sm"
            icon="plus"
            aria-label={several ? inEx('Add set') : undefined}
            onClick={onAddSet}
          >
            Add set
          </Button>
        )}
      </div>
    </>
  )
}

/* ---------- swipe on sets: delete, undo, copy (v1.3.11) ---------- */
// The swipe, the set-number menu and the Undo on the toast all come through here, so a set is
// removed, put back and copied the same way whichever you used, and always through the store's
// normal update: the sync sees an ordinary edit (with its _rev/baseRev), never an old snapshot
// written back over newer state.
//
// Rows have no id of their own, so whatever points at a row by its index has to move with it:
// the running hold (its callback writes the seconds to a row) and the rest a set started
// (timer.forSet). Removing the set either one belongs to stops it first; Undo does not start it
// again. Rows above or below just shift.
let holdAt: { owner: HoldRow; idx: number; i: number } | null = null // { owner, idx, i }: the row a running hold will write to (startTimed)
let flashSeq = 0
/** The row a hold was started for (startTimed, or the restored hold's owner). */
interface HoldRow {
  idx: number
  i: number
}
// UI state written from here and from effects; a test that stubs the UI store without setState
// simply does not see it.
const setUI = (patch: Partial<UIState>) => useUI.setState?.(patch)
const shiftRowRefs = (idx: number, from: number, by: number) => {
  if (holdAt && holdAt.idx === idx && holdAt.i >= from) holdAt = { ...holdAt, i: holdAt.i + by }
  // The hold's saved owner (useUI.work.owner, what a reload brings it back to) moves with it.
  const wk = useUI.getState().work
  if (wk?.owner && wk.owner.idx === idx && wk.owner.i >= from)
    setUI({ work: { ...wk, owner: { ...wk.owner, i: wk.owner.i + by } } })
  const rest = useUI.getState().timer
  if (rest && rest.forIdx === idx && rest.forSet != null && rest.forSet >= from)
    setUI({ timer: { ...rest, forSet: rest.forSet + by } })
}
/** The number a set row shows: counted per phase (warm-ups and work sets each from 1), and a
 *  timed per-side L/R pair as one set. */
function setNumberAt(sets: readonly SetRow[], i: number) {
  const s = sets[i]
  const warm = isWarmupRow(s)
  const phaseNum = sets.slice(0, i + 1).filter((x) => isWarmupRow(x) === warm).length
  return s?.side ? Math.ceil(phaseNum / 2) : phaseNum
}
/** Removes set `i` of active entry `idx`, with an Undo on the toast. In a live session one set
 *  always stays (removeRowAt); the editor of a saved workout may take them all. */
/** What Undo needs to put removed rows back (deleteActiveSet). */
export interface DeletedSet {
  activeId: string | null | undefined
  idx: number
  entryId: string | undefined
  i: number
  rows?: SetRow[]
  /** One row, as tokens from before pairs were removed together carried it. */
  row?: SetRow
}

export function deleteActiveSet(idx: number, i: number, { editing = false } = {}) {
  const A = useStore.getState().S.active
  const e = A?.entries?.[idx]
  const row = e?.sets?.[i]
  if (!A || !e?.sets || !row) return false
  const ui = useUI.getState()
  // A timed per-side hold is an L row and an R row that read as one set: both go, and both come back.
  const [start, count] = setSpanAt(e.sets, i)
  if (!editing && e.sets.length <= count) {
    ui.toast('Keep at least one set, champ')
    return false
  }
  const inSpan = (j: number | null | undefined) => j != null && j >= start && j < start + count
  let stopped = false
  const holdHere =
    ui.work &&
    ((holdAt && holdAt.idx === idx && inSpan(holdAt.i)) ||
      (ui.work.owner && ui.work.owner.idx === idx && inSpan(ui.work.owner.i)))
  if (holdHere) {
    holdAt = null
    ui.stopWork()
    stopped = true
  }
  const rest = ui.timer
  if (rest && rest.forIdx === idx && inSpan(rest.forSet)) {
    ui.stopRest()
    stopped = !rest.ready || stopped
  }
  shiftRowRefs(idx, start + count, -count)
  const n = setNumberAt(e.sets, i)
  const warm = isWarmupRow(row)
  const token: DeletedSet = {
    activeId: A.id,
    idx,
    entryId: e.id,
    i: start,
    rows: structuredClone(e.sets.slice(start, start + count)),
  }
  useStore.getState().update((s) => {
    const en = s.active?.entries?.[idx]
    if (!en?.sets) return
    if (editing) en.sets.splice(start, count)
    else en.sets = removeRowAt(en.sets, i)
  }, true)
  const msg = warm ? 'Warm-up gone.' : stopped ? `Set ${n} gone. Its timer stopped too.` : `Set ${n} gone.`
  ui.toast(msg, { action: 'Undo', onAction: () => undoDeleteSet(token) })
  return true
}
/** Puts a removed set back exactly as it was, at its old place in the same exercise. If the
 *  exercise moved, it is found by its id; if it is gone, or the workout is, there is nothing to
 *  put it back into. */
export function undoDeleteSet(token: DeletedSet) {
  const A = useStore.getState().S.active
  const ui = useUI.getState()
  const at =
    !A || A.id !== token.activeId
      ? -1
      : A.entries[token.idx]?.id === token.entryId
        ? token.idx
        : A.entries.findIndex((en) => en.id === token.entryId)
  if (at < 0) {
    ui.toast('Too late, that one’s gone')
    return false
  }
  const rows = token.rows || (token.row ? [token.row] : [])
  const i = Math.min(token.i, A?.entries[at]?.sets?.length ?? 0)
  shiftRowRefs(at, i, rows.length)
  useStore.getState().update((s) => {
    const en = s.active?.entries[at]
    if (!en) return
    en.sets = rows.reduce((acc, r, k) => insertRowAt(acc, i + k, r), en.sets ?? [])
  }, true)
  setUI({ setFlash: { idx: at, i, id: ++flashSeq } })
  return true
}
/** "One more like this one": a copy of set `i` right below it (lib/history.js copyRowAt). */
export function copyActiveSet(idx: number, i: number) {
  const e = useStore.getState().S.active?.entries?.[idx]
  if (!e?.sets?.[i]) return false
  const { start, end } = copySpanAt(e.sets, i)
  shiftRowRefs(idx, end + 1, end - start + 1)
  useStore.getState().update((s) => {
    const en = s.active?.entries?.[idx]
    if (en?.sets) en.sets = copyRowAt(en.sets, i)
  }, true)
  setUI({ setFlash: { idx, i: end + 1, id: ++flashSeq } })
  useUI.getState().toast('Copied. One more like that one.')
  return true
}

/* ---------- active workout ---------- */
export function removeActiveExercise(idx: number) {
  // Clear the work callback before indexes can shift. This also protects a confirmation sheet
  // that was opened first and confirmed after a timed hold started.
  useUI.getState().stopWork()
  // A rest countdown belongs to the exercise whose set started it (timer.forIdx). Removing that
  // exercise ends the rest — there is nothing left to rest for. Removing any other exercise
  // keeps the countdown and only re-points it, so a pause you are in the middle of survives
  // tidying up the list.
  const rest = useUI.getState().timer
  if (rest && rest.forIdx === idx) useUI.getState().stopRest()
  else useUI.getState().shiftRestOwner(idx + 1, -1)
  useStore.getState().update((s) => {
    if (!s.active || !Array.isArray(s.active.entries)) return
    if (idx < 0 || idx >= s.active.entries.length) return
    s.active.entries.splice(idx, 1)
    cleanupSg(s.active.entries)
    if (s.active.cur != null && idx < s.active.cur) s.active.cur--
    if ((s.active.cur ?? 0) >= s.active.entries.length) s.active.cur = Math.max(0, s.active.entries.length - 1)
  }, true)
}

// Whether a set row sits wholly between the fixed bars at the top and at the bottom: the status bar
// and the connection bar above, the tab bar and the rest or hold bar below. The Cards header
// scrolls with the page, so it takes nothing off the top, and a row is short enough to be all in
// or all out.
const rowOnScreen = (el: HTMLElement) => {
  if (typeof window === 'undefined' || typeof el.getBoundingClientRect !== 'function') return false
  const r = el.getBoundingClientRect()
  let bottom = window.innerHeight
  for (const id of ['timer', 'tabbar']) {
    const bar = document.getElementById(id)
    const top = bar && typeof bar.getBoundingClientRect === 'function' ? bar.getBoundingClientRect().top : null
    if (top != null && top < bottom) bottom = top
  }
  return r.bottom <= bottom && r.top >= coveredTop()
}
// How much of the top of the screen the fixed bars cover. The installed web app draws the page
// under the translucent status bar (viewport-fit=cover), and the connection bar (SyncBanner) sits
// below it while there is no server to reach. index.css keeps the two as --sat and --conn, but a
// custom property's computed value is the expression as text ("env(...)"), not a length. So it is measured off an element that is that tall.
const coveredTop = () => {
  const probe = document.createElement('div')
  probe.style.cssText =
    'position:fixed;top:0;left:0;width:0;height:calc(var(--sat) + var(--conn));visibility:hidden;pointer-events:none'
  document.body.appendChild(probe)
  const inset = probe.offsetHeight || 0
  probe.remove()
  return inset
}

// `A` is S.active, handed in by Workout, which draws this only while a session runs.
function ActiveWorkout({ A }: { A: ActiveSession }) {
  const nav = useNavigate()
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  // Whether "Ask the Coach" is on the exercise menu (lib/use-coach-gate.js).
  const coachGate = useCoachGate()
  // Only what this screen shows of the two timers: the whole UI store here re-rendered every card
  // of the workout once a second while a rest or a hold counted down (`left` changes each tick).
  const liveRest = useUI((s) => s.startRest)
  const stopRest = useUI((s) => s.stopRest)
  const stopWork = useUI((s) => s.stopWork)
  const working = useUI((s) => !!s.work)
  const workKey = useUI((s) => s.work?.endsAt)
  const timerKey = useUI((s) => s.timer && `${s.timer.endsAt}:${s.timer.forIdx ?? ''}`)
  const readyRestEnds = useUI((s) => (s.timer?.ready ? s.timer.endsAt : undefined))
  const editing = !!A.editingWorkoutId
  const paused = isPaused(A)
  // Paused here, by a reload of a paused workout or on another device (#976): the timers hold too.
  useEffect(() => {
    if (paused) useUI.getState().pauseAuto()
  }, [paused])
  // A past workout has no rest to time — the sets were done days ago. The work timer for
  // timed sets stays, since counting a hold is how its duration gets entered.
  const startRest = A.backfill || editing ? () => {} : liveRest
  const units = supersetUnits(A.entries)
  const cur =
    A.cur !== undefined && Number.isInteger(A.cur) ? Math.min(Math.max(A.cur, 0), Math.max(0, A.entries.length - 1)) : 0
  const unit = A.entries.length ? unitOf(units, cur) : []
  const unitIdx = units.findIndex((u) => u === unit)
  const isSuperset = unit.length > 1
  // Cards show one unit at a time with Prev/Next + swipe; list and compact stack every unit so
  // the whole session is visible and scrollable (Settings → During a workout → Workout view,
  // seeded onto s.active and overridable for this session from the header ⋮). compact is list
  // with the per-exercise media, tag chips, note lines, "last time" and progression line
  // stripped — just names, the one-line plan and set rows. Every set handler below is already entry-index
  // parameterised, so these only change what is rendered — completion, rest, top-weight and
  // auto-advance share one path. Unknown/absent values read as cards, keeping every
  // pre-existing profile (and a session started before this field) as it was.
  const requestedView = A.workoutView || S.workoutView
  const workoutView = ['list', 'compact', 'focus'].includes(requestedView) ? requestedView : 'cards'
  const listMode = workoutView === 'list' || workoutView === 'compact'
  const focusMode = workoutView === 'focus'
  const dense = workoutView === 'compact'
  // A superset's heading: its own name and rest between rounds when it has them (#292).
  const ssTitle = (u: number[]) => {
    const m = supersetMeta(A.entries, u, { onTarget: true })
    // A circuit says what it is: "Finisher · AMRAP · 12:00 on the clock" (lib/circuit.js).
    const circ = circuitOf(A.entries, u, { onTarget: true })
    if (circ) return m.name ? `${m.name} · ${circuitLine(circ)}` : circuitLine(circ)
    if (m.rest > 0) return `${m.name || 'Superset'} · back-to-back, ${fmtRest(m.rest)} rest after each round`
    return m.name
      ? `${m.name} · do these back-to-back, rest when done`
      : 'Superset · do these back-to-back, rest when done'
  }
  // Collapse finished exercises in the list (#241). The current unit stays open, superset
  // members included, until you move on (ticking its last set does that, see toggle); an empty
  // exercise or a half-done warm-up or side stays open too.
  // The session's own choice (the Layout menu) wins over the saved one (Settings → Workout), the
  // way the layout itself does, so someone who always wants it switches it on once.
  const collapseOn = listMode && !!(A.collapseCompleted ?? S.collapseCompleted)
  // Cards and Focus: Prev, Next and the swipe jump over finished exercises (#523).
  const skipDone = !listMode && S.skipCompleted === true
  // A routine that is one circuit and nothing else (Plan → routine → Routine type) opens on its
  // player, ready to start: that is the whole point of it. Once per workout, and only before any set.
  useEffect(() => {
    const live = useStore.getState().S.active
    if (!live || live.editingWorkoutId || live.backfill || circuitAutoOpened.has(live.id)) return
    const us = supersetUnits(live.entries || [])
    const only = us[0]
    if (us.length !== 1 || !only || !circuitOf(live.entries, only, { onTarget: true })) return
    if (live.entries.some((e) => e.sets?.some((x) => x.done))) return
    circuitAutoOpened.add(live.id)
    if (!useCircuit.getState().run && only[0] !== undefined) useCircuit.getState().openAt(only[0])
  }, [A.id])
  // Cards and Focus: when the rest after a timed exercise's last set runs out, the next exercise
  // comes up on its own (#532, lib/supersetFlow.js advanceAfterTimedRest), and after any exercise
  // with Settings → Workout → "Next exercise when the rest ends" on (#1017). Once per rest.
  useEffect(() => {
    const readyRest = useUI.getState().timer
    if (readyRestEnds === undefined || !readyRest?.ready || listMode || editing) return
    const live = useStore.getState().S.active
    if (!live) return
    // #1017: with "Next exercise when the rest ends" on, weighted work moves on too.
    const every = useStore.getState().S.autoNextExercise === true
    const timed = (idx: number) =>
      every || modeOf({ ...(live.entries[idx]?.target || {}), id: live.entries[idx]?.id }) === 'time'
    const to = advanceAfterTimedRest(
      live.entries,
      supersetUnits(live.entries),
      readyRest.forIdx ?? -1,
      live.cur ?? 0,
      timed,
    )
    if (to != null)
      update((s) => {
        if (s.active && s.active.cur === live.cur) s.active.cur = to
      })
  }, [readyRestEnds])
  // A finished unit you tapped open again to look at or fix (Discord: "minimize completed exercises
  // so I view only what I have yet to do"). This screen's own memory: a reload folds it back.
  // Keyed by index like the units, so a different number of exercises starts over.
  const [openedState, setOpenedState] = useState(() => ({ len: A.entries.length, keys: new Set<string>() }))
  const opened = openedState.len === A.entries.length ? openedState.keys : new Set<string>()
  const finished = (u: number[]) =>
    u.every((idx) => {
      const sets = A.entries[idx]?.sets ?? []
      return sets.length > 0 && sets.every((s) => s.done)
    })
  const collapsed = new Set(
    collapseOn
      ? units.filter((u) => !u.includes(cur) && !opened.has(u.join('-')) && finished(u)).map((u) => u.join('-'))
      : [],
  )
  const setUnitOpen = (key: string, open: boolean) =>
    setOpenedState((prev) => {
      const keys = new Set(prev.len === A.entries.length ? prev.keys : [])
      if (open) keys.add(key)
      else keys.delete(key)
      return { len: A.entries.length, keys }
    })
  const wc = workoutControls(S)
  // Superset flow: center the actionable row when completing a set moves to the partner or
  // back to the first exercise of the next round. Entry-bound maps keep repeated exercise IDs
  // distinct, while each rendered set index identifies the existing row within that entry.
  const exRefs = useRef(new Map<ActiveEntry, HTMLElement>())
  const setRefs = useRef(new Map<ActiveEntry, Map<number, HTMLElement>>())
  const focusPointerEpoch = useRef(0)
  const bindExRef = (entry: ActiveEntry | undefined, el: HTMLElement | null) => {
    if (!entry) return
    if (el) exRefs.current.set(entry, el)
    else {
      exRefs.current.delete(entry)
      setRefs.current.delete(entry)
    }
  }
  const bindSetRef = (entry: ActiveEntry | undefined, setIdx: number, el: HTMLElement | null) => {
    if (!entry) return
    let refs = setRefs.current.get(entry)
    if (el) {
      if (!refs) {
        refs = new Map()
        setRefs.current.set(entry, refs)
      }
      refs.set(setIdx, el)
    } else if (refs) {
      refs.delete(setIdx)
      if (!refs.size) setRefs.current.delete(entry)
    }
  }
  const progressHighWater = useRef(A.entries.map((e) => (e.sets ?? []).filter((s) => s.done).length))
  // The marks are index-keyed, and removing an exercise shifts every index above it down
  // (removeActiveExercise splices). Re-baseline whenever the list length changes, otherwise a
  // shifted exercise inherits its predecessor's mark and its real progress reads as a re-check.
  useEffect(() => {
    progressHighWater.current = A.entries.map((e) => (e.sets ?? []).filter((s) => s.done).length)
  }, [A.entries.length])
  // A removed set takes its tick with it (deleteActiveSet): the exercise's mark comes down to what
  // is ticked now, or ticking the next set would read as a re-check and start no rest. Only on the
  // way down; a set added or put back by Undo leaves the mark where it is.
  const setCounts = A.entries.map((e) => e.sets?.length ?? 0)
  const lastCounts = useRef(setCounts)
  useEffect(() => {
    const was = lastCounts.current
    lastCounts.current = setCounts
    if (was.length !== setCounts.length) return
    setCounts.forEach((n, k) => {
      if (n < (was[k] ?? 0))
        progressHighWater.current[k] = Math.min(
          progressHighWater.current[k] || 0,
          (A.entries[k]?.sets ?? []).filter((s) => s.done).length,
        )
    })
  }, [setCounts.join(',')])
  // The one-time swipe hint (v1.3.11): the first time the screen shows an unticked set with swiping
  // on, that row nudges toward delete and toward copy, with a chip under it saying so. Seen once
  // per person (S.hints, synced), not per device. In Cards only the exercise on screen qualifies.
  // It waits for a quiet moment: the nudge moves the row, and a tick tapped while it moves lands
  // where the circle was a moment ago, so the tap is lost (iOS UI test, CI 10-13: the first set
  // ticked a second after the workout opened never ticked). HINT_QUIET_MS without a touch first.
  const hintSeen = !!(S.hints && S.hints.swipeSets)
  const hintTm = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    if (!wc.swipeSets || hintSeen || !A.entries.length) return
    const startedAt = Date.now()
    let tm: ReturnType<typeof setTimeout> | undefined
    const quietIn = () => Math.max(HINT_DELAY_MS - (Date.now() - startedAt), lastTouchAt + HINT_QUIET_MS - Date.now())
    const later = () => {
      const wait = quietIn()
      if (wait > 0) {
        tm = setTimeout(later, wait)
        return
      }
      show()
    }
    const show = () => {
      const A2 = useStore.getState().S.active
      if (!A2 || useStore.getState().S.hints?.swipeSets) return
      const c = Math.min(Math.max(A2.cur || 0, 0), A2.entries.length - 1)
      const shownUnit = unitOf(supersetUnits(A2.entries), c)
      const order = listMode ? [c, ...A2.entries.keys()] : shownUnit
      let at: { idx: number; i: number } | null = null
      for (const k of order) {
        const j = A2.entries[k]?.sets?.findIndex((x) => !x.done) ?? -1
        if (j >= 0) {
          at = { idx: k, i: j }
          break
        }
      }
      if (!at) return
      update((s) => {
        s.hints = { ...(s.hints || {}), swipeSets: true }
      })
      const id = Date.now()
      setUI({ swipeHint: { ...at, id } })
      clearTimeout(hintTm.current)
      hintTm.current = setTimeout(() => {
        if (useUI.getState().swipeHint?.id === id) setUI({ swipeHint: null })
      }, 6000)
    }
    later()
    return () => clearTimeout(tm)
  }, [wc.swipeSets, hintSeen, A.entries.length, cur, listMode])
  useEffect(
    () => () => {
      clearTimeout(hintTm.current)
      setUI({ swipeHint: null, setFlash: null })
    },
    [],
  )
  useEffect(() => {
    const liveEntries = new Set(A.entries)
    for (const entry of exRefs.current.keys()) {
      if (!liveEntries.has(entry)) exRefs.current.delete(entry)
    }
    for (const entry of setRefs.current.keys()) {
      if (!liveEntries.has(entry)) setRefs.current.delete(entry)
    }
  })
  // What this render shows, for a scroll that may run after it (below): the store clones the
  // whole state on every write and the ref maps above are keyed by entry object, so an entry
  // kept from an earlier render can be a key nothing is under any more.
  const shown = useRef<{ entries: ActiveEntry[]; cur: number }>({ entries: A.entries, cur })
  shown.current = { entries: A.entries, cur }
  // The marker's index when the effect below last ran. The effect also runs on mount, when two
  // exercises are paired, on List → Cards and when a unit is moved up or down. Each of those used
  // to ask for the same scroll, and a sheet closing in the same tap (the weigh-in sheet a session
  // starts through, the exercise ⋯ menu, the Layout menu) undid it on the spot. Once the scroll
  // waits for that restore they would land, and a session started through the weigh-in sheet
  // would open with its header off screen. So a run the marker did not cause scrolls only a row
  // that is off screen, and never while a sheet is still putting the page back. Coming back to
  // the session with the row below the fold still brings it back, as it always did.
  const lastCur = useRef<number | null>(null)
  useEffect(() => {
    // Judged by index alone. A unit moved up or down carries the marker's index with it, and
    // moveUnitAt records the new index here itself before this runs, so that reads as no move;
    // a superset of two rows of the same exercise still reads the tick from one to the other as
    // a move.
    const was = lastCur.current
    lastCur.current = cur
    const moved = was != null && was !== cur
    if (!isSuperset) return
    // A superset is one card in every layout, so moving the marker from one member to the next
    // does not change which `.wl-unit` is current: the list's own scroll (to `.wl-unit.cur`)
    // stands still, and the partner's row stays below the fold. The member rows carry their refs
    // in the list too, so the next member's row is brought into view here the same way the cards
    // view does it — but only when the marker moved WITHIN this superset (member → member). A
    // move that leaves the unit (the next unit after a round, revealCur) is the list's own job,
    // and mount/pairing/layout switches are not moves at all, where the list leaves "current" put.
    if (listMode && (!moved || was == null || !unit.includes(was))) return
    // A run the marker did not cause, with a sheet closing in the same tap, never scrolled: the
    // restore undid it. Keep that by not asking at all. Asking after the restore and then judging
    // the row would centre a first row that a tall first block (a note, "Last time", the
    // progression line) pushes partly under the tab bar, and scroll the header away.
    if (!moved && scrollRestorePending()) return
    // Rating the set (RIR or RPE, one picker) closes the sheet and ticks the set in one tap, and
    // the sheet's un-pin puts the page back where it stood, now and once more a frame later
    // (components/Modals.jsx). A scroll asked for in this same commit was undone a few ms later,
    // every time, and the partner's row stayed below the fold. With no sheet closing in the last
    // third of a second, afterScrollRestore runs this at once, as the tick always did.
    return afterScrollRestore(() => {
      const { entries, cur: at } = shown.current
      const entry = entries[at]
      // Cards centres the actionable set row so a tall first block does not push it off; the list
      // has the whole session stacked under a pinned header, so it brings the next member's
      // exercise block (its name first) up under the header, not the set field — you want to see
      // which exercise you are on, then the row. Fall back to the row/block the other way round.
      const firstIncomplete = entry?.sets?.findIndex((s) => !s.done) ?? -1
      const setIdx = firstIncomplete >= 0 ? firstIncomplete : (entry?.sets?.length ?? 0) - 1
      const row = setIdx >= 0 && entry ? setRefs.current.get(entry)?.get(setIdx) : undefined
      const block = entry && exRefs.current.get(entry)
      const el = listMode ? block || row : row || block
      if (!el || typeof el.scrollIntoView !== 'function') return
      if (!moved && rowOnScreen(el)) return
      // In the list the header is pinned over the page: land the block below it (block:'start',
      // fed the header's current height like scrollToUnit) rather than behind it. Cards has no
      // pinned header, so the actionable row is centred as it was.
      if (listMode) {
        const hdrH = hdrRef.current?.offsetHeight
        if (hdrH) listRef.current?.style.setProperty('--whdr-h', hdrH + 'px')
        const still =
          typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        el.scrollIntoView(still ? { block: 'start' } : { block: 'start', behavior: 'smooth' })
      } else {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    })
  }, [cur, isSuperset, listMode, A.entries.length])
  // The list opens at the exercise you are on, not at the top of the session (issue #224): you
  // switch to it mid-workout to look at what comes before and after. Only on the way in — once
  // the list is open, "current" moves because you tick rows in it, and a list that scrolls
  // itself under your thumb is worse than one that stays put. List ↔ Compact counts as a way
  // in: the rows change height, so the same scroll offset lands somewhere else.
  //
  // The scroll waits for the next frame rather than running in the effect itself. App.tsx
  // restores the route's remembered position in a frame it asked for during the same commit
  // (a back navigation), and a sheet closing (⋯ → Layout → List) puts the page back
  // where it was before the sheet opened, in an effect cleanup that runs before this one —
  // both would win over a scroll made right here. A frame asked for now runs after theirs.
  const listRef = useRef<HTMLDivElement>(null)
  const hdrRef = useRef<HTMLDivElement>(null)
  const [visibleExercise, setVisibleExercise] = useState(cur)
  useEffect(() => {
    setVisibleExercise(cur)
  }, [cur, listMode, A.id])
  useEffect(() => {
    if (!listMode) return
    let frame: number | undefined
    const measure = () => {
      frame = undefined
      const line = (hdrRef.current?.getBoundingClientRect().bottom || 0) + 24
      const rows = [...(listRef.current?.querySelectorAll<HTMLElement>('.wl-unit') || [])]
        .map((el) => ({ index: Number(el.dataset.exidx), rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.height > 0 && rect.bottom > line && rect.top < window.innerHeight)
      if (rows[0]) setVisibleExercise(rows[0].index)
    }
    const onScroll = (event: Event) => {
      // Revealing a chip scrolls the header horizontally, not the exercise list.
      if (event.target instanceof Node && hdrRef.current?.contains(event.target)) return
      if (frame === undefined) frame = window.requestAnimationFrame(measure)
    }
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
      if (frame !== undefined) window.cancelAnimationFrame(frame)
    }
  }, [listMode, A.id])

  useEffect(() => {
    if (!listMode) return
    const schedule = (callback: () => void) =>
      window.requestAnimationFrame ? window.requestAnimationFrame(callback) : window.setTimeout(() => callback(), 0)
    const cancel = (frame: number) =>
      window.cancelAnimationFrame ? window.cancelAnimationFrame(frame) : window.clearTimeout(frame)
    // scrollToUnit (below) clears the sticky header at whatever height it has right now.
    const frame = schedule(() => scrollToUnit(listRef.current?.querySelector('.wl-unit.cur')))
    return () => cancel(frame)
  }, [workoutView])

  const total = setUnitsTotal(A.entries)
  const done = setsDoneActive(A)
  // The volume so far (#774), in the header every layout shares. It shows from the first second
  // whenever the session holds something to weigh, so nothing moves when the first set is
  // ticked; runs, holds and bodyweight work alone have no tonnage to show.
  const vol = sessionVolume(A, S)
  const weighable =
    vol > 0 ||
    A.entries.some((e) => {
      const c = { ...(e.target || {}), id: e.id }
      return modeOf(c) === 'reps' && !isBw(c)
    })

  // An exercise with a unit of its own (#657) is changed in that unit, as it is shown and typed:
  // a weight from its row, a cascade, an added set or warm-up.
  // An index that no longer holds an entry (a sheet that outlived it) changes nothing.
  const mutEntry = (idx: number, fn: (e: LiveEntry) => void) =>
    update((s) => {
      inEntryUnit(s, idx, (e) => {
        if (isLiveEntry(e)) fn(e)
      })
    }, true)
  // Clearing an optional field drops the key rather than storing null, so a set only carries
  // what was actually logged — in the session, in history and in a backup.
  const setField = (idx: number, i: number, field: SetNumField, v: number | null | undefined) =>
    mutEntry(idx, (e) => {
      const row = e.sets[i]
      if (!row) return
      if (v == null) delete row[field]
      else row[field] = v
      // Typing a duration IS the new plan, the same way ticking the row ends it: a plan a displaced
      // hold put aside must not outrank what you just typed, or the field would read 45 and the ▶
      // would still hold the 30 the row was asking for before.
      if (field === 'sec') delete row.planSec
      // A cardio row with a distance (#887): its speed follows the distance and the minutes.
      if (field === 'km' || (field === 'min' && Number(row.km) > 0)) settleSpeed(row)
      // Changing a work set's weight cascades to the following inherited work sets, so a correction
      // carries through without retyping every row while explicit manual exceptions stay put. A
      // warm-up edit stays on its own row, and the later rungs keep their ramp loads.
      if (field === 'w') {
        row.weightOrigin = WEIGHT_ORIGIN_MANUAL
        e.sets = cascadeWeight(e.sets, i, v, undefined, e.target?.backoffStep)
        rerampOpen(useStore.getState().S, e, i)
      }
      // A warm-up you changed is yours from now on ("Your last session" carries it, #525).
      const now = e.sets[i]
      if (now) e.sets[i] = markWarmupEdited(now, field)
    })
  const modeAt = (idx: number) => modeOf({ ...(A.entries[idx]?.target || {}), id: A.entries[idx]?.id })
  const addSet = (idx: number) =>
    mutEntry(idx, (e) => {
      const l = e.sets[e.sets.length - 1]
      const t: EntryTarget = e.target || {}
      const m = modeOf({ ...t, id: e.id })
      if (m === 'cardio')
        e.sets.push({
          min: l ? l.min : t.min || 20,
          speed: l ? l.speed : t.speed || 8,
          ...(Number(l?.km) > 0 ? { km: l?.km } : {}),
          ...inclineFrom(l || t),
          ...levelFrom(l || t),
          done: false,
        })
      else if (m === 'time') {
        const sec = l ? l.sec : t.sec || 45
        const w = l ? l.w || 0 : t.weight || 0
        // A timed per-side exercise is planned in pairs (buildWorkSets), so one more "set" is one
        // more hold on each side, not a lone row an L/R count would fall out of sync with.
        if (isPerSide(t)) e.sets.push({ sec, w, done: false, side: 'L' }, { sec, w, done: false, side: 'R' })
        else e.sets.push({ sec, w, done: false })
      } else {
        // An extra set past a pyramid copies the last one's target, Max included.
        const row: SetRow = { w: l ? l.w : 0, r: l ? l.r : t.reps, done: false, ...(l && l.max ? { max: true } : {}) }
        // A unilateral exercise keeps adding per-side rows (issue #60): seed each side from the
        // previous set's own side when it had one, else split the row's total evenly.
        e.sets.push(
          isPerSide(t)
            ? l && isSideSet(l)
              ? makeSideSet({ w: l.sides.L.w, r: (l.sides.L.r || 0) * 2 })
              : makeSideSet(row)
            : row,
        )
      }
    })
  const removeSet = (idx: number) =>
    mutEntry(idx, (e) => {
      e.sets = removeLastSet(e.sets)
    })
  const addWarmup = (idx: number) =>
    mutEntry(idx, (e) => {
      const m = modeOf({ ...(e.target || {}), id: e.id })
      const V: AppState = exView(S, e.id) ?? S
      // A warm-up of a dumbbell lift lands on a bell you own when the profile lists them (#376).
      const ramp =
        (m === 'reps' && ownedWeightsFor(V, { ...(e.target || {}), id: e.id })) || defaultIncrement(e.id, V.unit)
      const at = e.sets.findIndex((x) => !isWarmupRow(x))
      e.sets = insertWarmupRow(e.sets, m, { ...(e.target || {}), id: e.id }, ramp, barFloor(V, e.id))
      // A warm-up added by hand is part of your setup, so the block keeps its length next time.
      const added = at === -1 ? e.sets.length - 1 : at
      const row = e.sets[added]
      if (row) e.sets[added] = markWarmupEdited(row)
    })
  // The set-number menu's Remove and the swipe both go through deleteActiveSet, Undo and all.
  const removeSetAt = (idx: number, i: number) => deleteActiveSet(idx, i, { editing })
  const pairAt = (first: number, second: number) =>
    update((s) => {
      if (focusMode) focusPointerEpoch.current++
      if (s.active) s.active.entries = pairAdjacent(s.active.entries, first, second)
    })
  const unpairAt = (idx: number) =>
    update((s) => {
      if (focusMode) focusPointerEpoch.current++
      if (s.active) s.active.entries = unpairSuperset(s.active.entries, idx)
    })
  const onPairPrev = !isSuperset && cur > 0 ? () => pairAt(cur - 1, cur) : null
  const onPairNext = !isSuperset && cur < A.entries.length - 1 ? () => pairAt(cur, cur + 1) : null
  // `member`: the exercise ⋯ menu's move, which reorders a superset member inside its superset
  // (lib/active-workout-order.js moveActiveWorkoutEntry). The buttons below the exercise move the
  // whole unit. Both return the same index permutation, so everything below remaps the same way.
  const moveUnitAt = (at: number, direction: number, member = false) => {
    const ui = useUI.getState()
    const active = useStore.getState().S.active
    const canMove = member ? canMoveActiveWorkoutEntry : canMoveActiveWorkoutUnit
    if (ui.work || !canMove(active, at, direction)) return
    // Invalidate an old timed callback before indexes shift. A running rest is not cancelled:
    // it belongs to an exercise (timer.forIdx), and that exercise only changes position.
    ui.stopWork()
    focusPointerEpoch.current++
    update((s) => {
      const moved = (member ? moveActiveWorkoutEntry : moveActiveWorkoutUnit)(s.active, at, direction)
      if (!moved) return
      // The marker follows its unit: the superset card's scroll must not read that as a move.
      lastCur.current = s.active?.cur ?? null
      progressHighWater.current = moved.indices.map((index) => progressHighWater.current[index] ?? 0)
      const rest = useUI.getState().timer
      if (rest && rest.forIdx != null) {
        const forIdx = moved.indices.indexOf(rest.forIdx)
        if (forIdx >= 0) useUI.setState({ timer: { ...rest, forIdx } })
      }
    }, true)
  }

  const moveCurrentUnit = (direction: number) => moveUnitAt(cur, direction)

  // "Don't count for progression" from an exercise's ⋯ menu (Discord, asierlama: an injury day).
  // It stamps the entry's `noProg`, the flag a deload routine freezes onto its entries: the saved
  // workout keeps it (finish-workout.ts), and the next prescription and "last time" read past
  // this entry (history.ts entryExcluded). This exercise, this session; the routine is untouched.
  // Unlike a deload's, its rows keep the prescription through any rebuild (builtOutOfProgression),
  // so switching it off again leaves the numbers this session should count at. Counting one
  // exercise again also ends "the whole workout" from the header ⋮ (lib/session-noprog.js).
  const setNoProg = (idx: number, on: boolean) => update((s) => setEntryNoProg(s.active, idx, on))
  // A deload or rehab routine keeps its own exercises out (RoutineEdit). That is the routine's
  // setting, so its entries get the marker but no switch.
  const routineKeepsOut = (e: ActiveEntry | null | undefined) =>
    !!e?.rid && S.routines.some((r) => r.id === e.rid && r.excludeFromProgression === true)
  // The same for the whole session from the header ⋮ (Discord, asierlama: "exclude the current
  // workout" on an injury day): every exercise gets the marker, and one added later joins them.
  // Absent when a deload or rehab routine already keeps every exercise out, since nothing is left
  // for the switch to change. Off counts them all again, apart from those.
  const noProgSwitchable = !A.entries.length || A.entries.some((e) => !routineKeepsOut(e))
  const toggleSessionNoProg = () => update((s) => setSessionNoProg(s.active, !sessionNoProg(s.active), routineKeepsOut))
  // Warm-ups added in the session, and the rest or note edited on the exercise's settings sheet
  // from inside it, belong to this session only: the routine is the plan, and finishing never
  // edits it (lib/session-routines.js). This is the explicit way to keep them — an item in the
  // exercise's ⋯ menu, there only while the routine's slot says something else than the session
  // did. Sets, reps and weight are not part of it (routineChangesFromEntry).
  const restWord = (v: unknown) =>
    Number(v) > 0 ? fmtRest(Number(v)) : Number(v) < 0 ? 'No timer' : `Default (${fmtRest(S.restSec)})`
  const routineUpdateFor = (idx: number): BlockCallbacks['routineUpdate'] => {
    const entry = A.entries[idx]
    const routine = !editing && entry?.rid ? S.routines.find((r) => r.id === entry.rid) : null
    const found = routine && entry ? routineChangesFromEntry(routine, A.entries, idx, barFloor(S, entry.id)) : null
    if (!found || !routine || !entry) return null
    const activeId = A.id
    const entryId = entry.id
    return {
      // A rest reads as the wheel shows it: "3:00", and 0 (no rest of its own) as the default.
      sub: found.changes
        .map((c) =>
          c.key === 'note'
            ? 'Note'
            : c.key === 'warmupRows'
              ? 'Warm-ups' + ' → ' + ownRowsLine(c.to, 'Bar')
              : c.key === 'warmupSets'
                ? 'Warm-up sets' + ' ' + c.from + ' → ' + c.to
                : 'Rest' + ' ' + restWord(c.from) + ' → ' + restWord(c.to),
        )
        .join(' · '),
      run: () =>
        confirmSheet({
          title: `Update “${routine.name}”?`,
          message:
            'Copy this exercise’s warm-up sets, and the rest and note from its Exercise settings, into the routine. A note added for today stays with this workout. Your workout history is kept.',
          confirmText: 'Update routine',
          onConfirm: () => {
            let applied: unknown = null
            update((s) => {
              // The sheet can outlive the workout, or the exercise at this index: fail closed.
              const target = s.routines.find((r) => r.id === routine.id)
              if (!target || !s.active || s.active.id !== activeId || s.active.entries?.[idx]?.id !== entryId) return
              applied = updateRoutineFromEntry(target, s.active.entries, idx, barFloor(s, entryId ?? ''))
            })
            if (applied) useUI.getState().toast('Routine updated')
          },
        }),
    }
  }

  // "Keep these warm-ups" (#525): the rows on screen become the routine slot's own block, as a
  // share of today's first work weight. Only on a planned exercise with warm-ups to keep.
  const keepWarmupsFor = (idx: number) => {
    const entry = A.entries[idx]
    const routine = !editing && entry?.rid ? S.routines.find((r) => r.id === entry.rid) : null
    if (!routine || !entry || !(entry.sets || []).some(isWarmupRow)) return null
    const at = routineSlotIndex(routine, A.entries, idx)
    if (at < 0) return null
    const rows = ownWarmupsChange(routine.ex[at], entry, barFloor(S, entry.id ?? ''), { force: true })
    if (!rows) return null
    const activeId = A.id,
      entryId = entry.id
    return () => {
      let kept = false
      update((s) => {
        const target = s.routines.find((r) => r.id === routine.id)
        if (!target || !s.active || s.active.id !== activeId || s.active.entries?.[idx]?.id !== entryId) return
        const slot = target.ex[routineSlotIndex(target, s.active.entries, idx)]
        if (!slot) return
        keepOwnWarmups(slot, rows)
        kept = true
      })
      if (kept) useUI.getState().toast('Kept. Same warm-ups next time, scaled to your work weight.')
    }
  }

  // One prop object per entry so the card and list layouts share the exact same wiring. The
  // exercise-level actions (swap, move, remove) address the entry itself, so the "more" menu of
  // a superset member acts on that member, not on whatever the marker happens to point at.
  const swapExercise = (idx: number) => {
    if (focusMode) focusPointerEpoch.current++
    // The Coach, for a machine that's taken (#1003): the same door as the ⋯ menu's Ask the Coach.
    const coachOk =
      coachGate.ok && hasConsent(S) && !editing && (A.entries[idx]?.sets || []).some((x) => !isWarmupRow(x) && !x.done)
    if (coachOk) swapActiveWorkoutExercise(idx, { askCoach: () => workoutCoachSheet(idx, 'busy') })
    else swapActiveWorkoutExercise(idx)
  }
  const blockProps = (idx: number): BlockCallbacks => ({
    editing,
    onSwap: () => swapExercise(idx),
    onSwapBackup: (id) => {
      if (focusMode) focusPointerEpoch.current++
      swapActiveWorkoutToBackup(idx, id)
    },
    onMoveUp: () => moveUnitAt(idx, -1, true),
    onMoveDown: () => moveUnitAt(idx, 1, true),
    canMoveUp: canMoveActiveWorkoutEntry(A, idx, -1),
    canMoveDown: canMoveActiveWorkoutEntry(A, idx, 1),
    onRemoveExercise: () => confirmRemoveExercise(idx),
    busy: working,
    onToggle: (i, onFocusProgress) => checkedToggle(idx, i, undefined, { onFocusProgress }),
    onToggleSide: (i, side, onFocusProgress) => checkedToggle(idx, i, side, { onFocusProgress }),
    onField: (i, f, v) => setField(idx, i, f, v),
    onMutateSet: (i, fn) =>
      mutEntry(idx, (entry) => {
        const row = entry.sets[i]
        if (row) entry.sets[i] = fn(row)
      }),
    onAddSet: () => addSet(idx),
    onRemoveSet: () => removeSet(idx),
    onAddWarmup: () => addWarmup(idx),
    onKeepWarmups: keepWarmupsFor(idx),
    // Only with the Coach set up and agreed to, live (not a past workout), and something left to do.
    onAskCoach:
      coachGate.ok && hasConsent(S) && !editing && (A.entries[idx]?.sets || []).some((x) => !isWarmupRow(x) && !x.done)
        ? () => workoutCoachSheet(idx)
        : null,
    onRemoveSetAt: (i) => removeSetAt(idx, i),
    onCopySetAt: (i) => copyActiveSet(idx, i),
    onStartTimed: (i, onFocusProgress) => startTimed(idx, i, onFocusProgress),
    onProgressionSettings: editing ? null : () => openProgressionSettings(idx),
    onRest: editing ? null : () => openExerciseRest(idx),
    onNoProg: routineKeepsOut(A.entries[idx]) ? null : (on) => setNoProg(idx, on),
    routineUpdate: routineUpdateFor(idx),
  })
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
  // Logging a past workout (#284): the sets were done days ago, so one tap ticks them all and
  // offers the finish, the same sheet the last set of a live session opens. What went
  // differently is still edited on the rows before finishing.
  const markAllDone = () => {
    update((s) => {
      if (s.active) s.active.entries = markAllSetsDone(s.active.entries)
    }, true)
    const fresh = useStore.getState().S.active
    // Ticked here rather than row by row: without this, unticking and reticking one of them
    // would count as new progress and replay the flow a first tick runs.
    if (fresh) progressHighWater.current = fresh.entries.map((e) => (e.sets ?? []).filter((s) => s.done).length)
    workoutCompleteSheet()
  }
  // Adds an exercise after the current unit: the button under the session and the ⋯ menu's Add.
  const addExercise = () =>
    exercisePicker((ex, quick) => {
      // A freehand add inherits the current unit's routine (its `rid`) so it lands in that
      // routine's block in a combined session and gets a real prescription; a routine-less
      // freestyle session has no `rid` to inherit. It inherits the block's `noProg` too: an
      // exercise added to a rehab or deload routine's block is kept out of progression like the
      // rest of it, the way a swap or an edit there is — it takes the routine's own numbers and
      // never becomes the baseline the regular sessions progress from. An exercise kept out by
      // hand (its ⋯ menu) is that exercise's own choice for today and is not passed on; a session
      // kept out as a whole (the header ⋮) takes the new one with it (joinSessionNoProg).
      const curEntry = A.entries[A.cur ?? -1]
      const curRid = curEntry?.rid
      const routine = curRid ? S.routines.find((r) => r.id === curRid) : null
      const freestyle = !routine
      const noProg = !freestyle && builtOutOfProgression(curEntry, routine)
      // Freestyle has no routine prescription to apply: show the last target in the config
      // sheet and carry its completed rows forward. A planned session uses its configured
      // target when progression is off, while progression-enabled sessions keep their path.
      const seed = freestyle
        ? freestyleConfig(sessionHistory(S), { id: ex.id, ...pickedExerciseConfig(ex.id, undefined, S) })
        : null
      const commit = (cfg: SlotCfg) => {
        if (focusMode) focusPointerEpoch.current++
        update((s) => {
          if (!s.active) return
          // A planned session builds the exercise the way its routine would (prescription, reps
          // source, target); freestyle reproduces what you did last time (buildSessionEntry).
          const built = buildSessionEntry(s, ex.id, cfg, routine, curEntry)
          const insertAt = insertionIndexAfterCurrentUnit(
            supersetUnits(s.active.entries),
            s.active.cur,
            s.active.entries.length,
          )
          // `addedInSession`: the finish summary offers to keep it in the routine (#592).
          s.active.entries.splice(
            insertAt,
            0,
            joinSessionNoProg(s.active, {
              id: ex.id,
              ...built,
              ...(curRid ? { rid: curRid, addedInSession: true } : {}),
              ...(noProg ? { noProg: true } : {}),
            }),
          )
          s.active.cur = insertAt
          useUI.getState().shiftRestOwner(insertAt, 1)
        })
      }
      // The "+" on a picker row reads as "add this now" — routed through the same detail
      // sheet before, so it added nothing until you'd scrolled past it and found the real
      // button. Quick-add commits with the same default (or, freestyle, last-session) config
      // the sheet would have opened with; tapping the row still opens that sheet for anyone
      // who wants to set sets/reps first.
      if (quick) {
        commit(seed || pickedExerciseConfig(ex.id, undefined, S))
        useUI.getState().toast(`“${exerciseNameText(ex)}” added to ${routine ? routine.name : 'Freestyle'}`)
      }
      // The confirm names what it changes: this workout, never the routine behind it.
      else
        exConfigSheet(ex, null, commit, null, routine, seed, null, 'Add to this workout', {
          freestyle: freestyle ? 'add' : false,
        })
    })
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
  // An exercise's own rest, from its ⋯ menu: the default, no timer, or a time of its own, as on
  // its settings sheet. Like everything edited on the exercise from inside the session it is this
  // session's; the menu's Update routine offers to keep it.
  const openExerciseRest = (idx: number) => {
    const state = useStore.getState().S
    const entry = state.active?.entries?.[idx]
    if (!state.active || !entry) return
    const activeId = state.active.id
    const entryId = entry.id
    const own = ownExerciseRest(entry.target)
    const setRest = (sec: number | null) =>
      update((s) => {
        const e = s.active?.id === activeId ? s.active?.entries?.[idx] : null
        if (!e || e.id !== entryId) return
        const { restSec: _sec, restOff: _off, ...target } = e.target || {}
        e.target = sec == null ? target : sec > 0 ? { ...target, restSec: sec } : { ...target, restOff: true }
      })
    menuSheet({
      title: 'Rest for this exercise',
      items: [
        {
          icon: 'timer',
          label: `Default (${fmtRest(state.restSec)})`,
          on: own == null,
          onClick: () => setRest(null),
        },
        { icon: 'pause', label: 'No timer', on: own === 0, onClick: () => setRest(0) },
        // The wheel opens on the rest that applies now (#735), 0:00 on it is no timer.
        {
          icon: 'clock',
          label: 'Pick a time',
          on: (own ?? 0) > 0,
          onClick: () =>
            durationSheet({
              title: 'Rest for this exercise',
              value: restWheelValue(own, state.restSec),
              max: REST_MAX,
              off: 'No timer',
              onDone: (v) => setRest(v > 0 ? v : 0),
            }),
        },
      ],
    })
  }
  const openProgressionSettings = (idx: number) => {
    const state = useStore.getState().S
    const entry = state.active?.entries?.[idx]
    if (!state.active || !entry?.id) return
    const activeId = state.active.id
    const entryId = entry.id
    const entryCount = state.active.entries.length
    // A combined session's entries each carry a `rid`; progression settings read from that
    // entry's own routine, not a session-wide one.
    const routine = state.routines.find((r) => r.id === entry.rid)
    // The sheet opens at the plan's sets and reps rather than today's prescription (see
    // plannedConfigOf), so saving it unchanged rebuilds the rows the entry already has.
    const opened = plannedConfigOf(entry)
    exConfigSheet(
      exOr(entryId),
      opened,
      (cfg) => {
        // Store updates clone the state tree. If this exact object is no longer at the captured
        // index, the list changed while the sheet was open; an id check alone cannot distinguish
        // duplicate occurrences of the same exercise, so fail closed before cloning again.
        // Every store write clones the tree (the bar-weight stepper inside this very sheet does
        // one), so object identity is useless here. Same workout, same list length and the same
        // exercise at the captured index is what "nothing shifted" means.
        const current = useStore.getState().S
        if (
          current.active?.id !== activeId ||
          current.active?.entries?.length !== entryCount ||
          current.active?.entries?.[idx]?.id !== entryId
        )
          return
        update((s) => {
          const activeEntry = s.active?.id === activeId ? s.active?.entries?.[idx] : null
          // The sheet may outlive its workout or entry. Never apply its result to whatever later
          // happens to occupy the same index.
          if (!activeEntry || activeEntry.id !== entryId) return
          const rows = activeEntry.sets ?? []
          const full = { ...cfg, id: entryId }
          // The weight the sheet showed is today's. Left as it was, it is not an edit of the plan's:
          // stamped as the plan, a later edit of the reps would restart from today's load as though
          // it had been typed in (nextPrescription), so the plan keeps its own.
          if ((cfg.weight || 0) === (opened.weight || 0) && activeEntry.planned?.weight != null)
            full.weight = activeEntry.planned.weight
          const activeRoutine = s.routines.find((r) => r.id === activeEntry.rid)
          // A config without a set count keeps the rows the session already has.
          if (!((full.sets ?? 0) > 0)) full.sets = rows.filter((x) => !isWarmupRow(x)).length || 1
          // The sheet edits sets, reps, weight and warm-ups as well as the rule — so the rows are
          // rebuilt from the new config exactly the way the session start builds them (same reps
          // source, same prescription, same stamped target, and in a workout logged into the past the
          // same history from before its day), and only what you already logged is
          // kept in place (done warm-ups first, then done work sets, then the fresh remainder).
          // Without a prescription only in a routine kept out of progression: an exercise kept out
          // by hand keeps its prescription, so its Undo leaves the numbers it should count at.
          // A freestyle exercise (no routine) follows only a rule picked on it: without one it is
          // rebuilt at the numbers the sheet was saved with, never at a linear step nobody picked (#910).
          const built = buildPlannedEntry(sessionHistory(s), full, activeRoutine, {
            noProg: (!activeRoutine && !full.prog) || builtOutOfProgression(activeEntry, activeRoutine),
          })
          const fresh = built.sets
          // A per-side set with one side ticked is logged work too, not a row to rebuild.
          const logged = (x: SetRow) => x.done || x.sides?.L?.done || x.sides?.R?.done
          const doneWarm = rows.filter((x) => logged(x) && isWarmupRow(x))
          const doneWork = rows.filter((x) => logged(x) && !isWarmupRow(x))
          const freshWarm = fresh.filter(isWarmupRow)
          const freshWork = fresh.filter((x) => !isWarmupRow(x))
          activeEntry.target = built.target
          activeEntry.plan = built.plan
          activeEntry.planned = built.planned
          if (built.carried) activeEntry.carried = true
          else delete activeEntry.carried
          activeEntry.sets = [
            ...doneWarm,
            ...freshWarm.slice(doneWarm.length),
            ...doneWork,
            ...freshWork.slice(doneWork.length),
          ]
        })
      },
      null,
      routine,
      null,
      null,
      undefined,
      { freestyle: routine ? false : 'edit' },
    )
  }

  // Remove a whole exercise from the session. The confirmation always asks first; in a
  // superset it asks WHICH exercise of the group to remove.
  const removeExercise = (idx: number) => {
    focusPointerEpoch.current++
    removeActiveExercise(idx)
  }
  const confirmRemoveExercise = (idx: number) => {
    const e = A.entries[idx]
    if (!e) return
    const hasDone = (e.sets || []).some((s) => s.done)
    confirmSheet({
      title: `Remove ${exerciseNameText(exOr(e.id ?? ''))}?`,
      message: hasDone
        ? 'The sets you logged for this exercise in this session will be lost.'
        : 'This removes the exercise from your current session.',
      confirmText: 'Remove',
      danger: true,
      onConfirm: () => removeExercise(idx),
    })
  }
  const removeExerciseSheet = () => {
    if (unit.length > 1) {
      useUI.getState().openSheet((close) => (
        <div>
          <h3>Remove exercise</h3>
          <div className="muted small" style={{ marginBottom: 12 }}>
            Which exercise in this superset do you want to remove?
          </div>
          <div className="list">
            {unit.map((idx) => (
              <div
                key={idx}
                className="item"
                onClick={() => {
                  close()
                  confirmRemoveExercise(idx)
                }}
              >
                <div className="grow">
                  <div className={`tt ${exerciseNameClass(exOr(A.entries[idx]?.id ?? ''))}`}>
                    {exerciseNameFor(exOr(A.entries[idx]?.id ?? ''))}
                  </div>
                </div>
                <Icon name="chevronRight" />
              </div>
            ))}
          </div>
        </div>
      ))
    } else confirmRemoveExercise(cur)
  }

  // A timed set is held, not typed. The work timer records what was actually held — an early
  // finish logs 0:38 of a 0:45 target rather than crediting the full prescription — and then
  // checks the set off through the normal path, so rest, supersets and the finish prompt all
  // behave exactly as they do for a reps set.
  // `startedAt`/`auto`: a hold the chain started by itself when its count-in ended (lib/auto-holds.js).
  const startTimed = (
    idx: number,
    i: number,
    onFocusProgress?: FocusProgress,
    { startedAt = null }: { startedAt?: number | null } = {},
  ) => {
    if (editing) return
    const e = A.entries[idx]
    const row = e?.sets?.[i]
    if (!e || !row) return
    // This tap may be the only one before the hold's countdown beeps (a timed first exercise):
    // get the audio context running while it still counts as a gesture (iOS, #152).
    unlock(S.sound)
    // How long to hold: the row's own seconds, unless it is carrying a plan from a hold that was
    // displaced before it finished. `sec` on a timed row is both the plan and the log, so writing
    // what a part-held set managed would otherwise become the next hold's target — 3 seconds of a
    // 30 second plank, and every hold after it is 3 seconds. planSec keeps the plan aside until
    // the row is held to the end, ticked, or given a duration you typed yourself, and it never
    // reaches S.workouts (lib/finish-workout.js).
    const plan = (!row.done && row.planSec) || row.sec || 45
    const owner: HoldRow = { idx, i }
    // A hold of an exercise whose holds run themselves gets the chain's controls on its bar, also
    // when it was started by hand: after it the chain carries on by itself.
    const auto = autoHoldsFor(useStore.getState().S, e.target)
    useUI
      .getState()
      .startWork(
        plan,
        exerciseNameText(exOr(e.id ?? '')),
        holdDone(owner, plan, onFocusProgress),
        { idx, i, id: e.id ?? '' },
        { startedAt, auto },
      )
    // After startWork: a hold it displaced has already written its seconds to its own row.
    holdAt = { owner, idx, i }
  }
  // What a hold hands back to its row: on its end, its Done, or a rest displacing it. Also bound
  // again to a hold restored after a reload (useUI.bindWork, below).
  const holdDone =
    (owner: HoldRow, plan: number, onFocusProgress?: FocusProgress): WorkDone =>
    (elapsed, { abandoned = false, chimed = false, endedAt } = {}) => {
      const { idx } = owner
      // The row may have moved while the hold ran (a set copied or removed above it): write to
      // where it is now. holdAt is that place (deleteActiveSet, copyActiveSet).
      const mine = holdAt?.owner === owner
      const i = mine && holdAt ? holdAt.i : owner.i
      if (mine) holdAt = null
      // A hold a rest displaced (useUI.abandonWork: a set ticked on another row, or another
      // exercise) keeps its seconds and nothing else. It is not a finish: the row stays unticked
      // and starts no rest, because the rest that displaced the hold is already counting down —
      // and the plan it was held against is put aside so the row still knows what it is asking for.
      if (abandoned) {
        // A row ticked by hand while its hold ran comes through here too — toggle starts the rest
        // that displaces the hold, so the hand-back lands on a row that is already ticked. It
        // still wants the seconds (that is what was held, not the target), but a finished row has
        // no use for a plan set aside.
        mutEntry(idx, (en) => {
          const r = en.sets[i]
          if (!r) return
          if (r.planSec == null && !r.done) r.planSec = plan
          r.sec = elapsed
        })
        return
      }
      mutEntry(idx, (en) => {
        const r = en.sets[i]
        if (!r) return
        r.sec = elapsed
        delete r.planSec
      })
      const restBefore = useUI.getState().timer
      if (!useStore.getState().S.active?.entries[idx]?.sets?.[i]?.done)
        toggle(idx, i, undefined, { quiet: chimed, onFocusProgress })
      // Holds that run themselves (lib/auto-holds.js). A hold that ran out while the phone was locked
      // is heard of late: its set is logged at the time it ended and its rest started then, so the
      // rest is as far along as it would have been. With no rest after it, the next hold counts in.
      const late = endedAt && Date.now() - endedAt > 1000 ? endedAt : null
      if (late)
        mutEntry(idx, (en) => {
          const r = en.sets[i]
          if (r?.done) r.at = late
        })
      const rest = useUI.getState().timer
      if (rest && rest !== restBefore && !rest.ready && !rest.paused) {
        if (late) useUI.getState().backdateRest?.(late)
        return
      }
      useUI.getState().autoAfterHold?.(late || Date.now())
    }
  // What the chain needs from this screen (store/useUI.js bindAuto): the next hold that starts by
  // itself, the move to its exercise, its start, and the holds after it for the locked phone.
  const timedAt = (idx: number) => {
    const live = useStore.getState().S.active
    const en = live?.entries?.[idx]
    return !!en && modeOf({ ...(en.target || {}), id: en.id }) === 'time'
  }
  const autoStartRef = useRef<((owner: HoldOwner, startedAt: number) => void) | null>(null)
  autoStartRef.current = (owner, startedAt) => {
    const live = useStore.getState().S.active
    const en = live?.entries?.[owner.idx]
    // Only the set it counted in for, while it is still that one and still open.
    if (!en || en.id !== owner.id || !en.sets?.[owner.i] || en.sets[owner.i]?.done || useUI.getState().work) return
    startTimed(owner.idx, owner.i, undefined, { startedAt })
  }
  useEffect(
    () =>
      useUI.getState().bindAuto?.({
        peek: () => {
          const live = useStore.getState().S
          const next = nextAutoHold(live, timedAt)
          return next && { ...next, id: next.id ?? '', label: exerciseNameText(exOr(next.id ?? '')) }
        },
        focus: (owner) => {
          if (!owner.current)
            update((s) => {
              if (s.active && s.active.entries?.[owner.idx]?.id === owner.id) s.active.cur = owner.idx
            })
        },
        startHold: (owner, startedAt) => autoStartRef.current?.(owner, startedAt),
        forecast: (owner) =>
          forecastHolds(useStore.getState().S, owner, { isTimed: timedAt, switchSec: SWITCH_SIDES_SEC }),
        stop: () =>
          update((s) => {
            if (s.active) s.active.autoHoldsOff = true
          }),
      }),
    [],
  )
  // A hold that came back from a reload has no handler yet: this screen gives it its own.
  const holdDoneRef = useRef(holdDone)
  holdDoneRef.current = holdDone
  useEffect(() => {
    useUI.getState().bindWork?.((wk) => {
      // From here on it is tracked like a hold started on this screen (holdAt), so a set copied or
      // removed above it moves it along.
      if (!wk.owner) return () => {} // bindWork only calls this for a hold with an owner
      const owner: HoldRow = { idx: wk.owner.idx, i: wk.owner.i }
      holdAt = { owner, idx: owner.idx, i: owner.i }
      return (...a) => holdDoneRef.current(owner, wk.total)(...a)
    })
  }, [])

  // `quiet`: the hold that ticks this set has just ended with the chime and its buzz pattern
  // (store/useUI.js). The tick's own beep would sound over the chime's first note and clip it,
  // and its short buzz would cut the pattern off: a new vibrate call replaces the running one.
  // A set that just set a record (lib/set-records.js) gets its own buzz and, with sounds on, two
  // bright notes after the tick's beep: the trophy on the row says which record it was.
  const cheerRecord = (idx: number, i: number) => {
    const st = useStore.getState().S
    const e = st.active?.entries?.[idx]
    if (!e || !liveRecordsOn(st) || modeAt(idx) !== 'reps') return
    const formula = formulaOf(st)
    const kinds =
      entryRecords(e, recordBaseline(sessionHistory(st), e.id, { as: entryDbLoad(e), formula }), formula)[i] || []
    if (!kinds.length) return
    vibrate([40, 60, 40, 60, 120])
    if (recordSoundOn(st)) {
      beep(st.sound, 1320, 0.1, 0.14)
      beep(st.sound, 1760, 0.22, 0.26)
    }
    // Spoken cues (Settings → Timer alerts → Voice): the style's line for a record, or a clip.
    cues.record()
  }
  const toggle = (
    idx: number,
    i: number,
    side?: Side,
    { quiet = false, onFocusProgress }: { quiet?: boolean; onFocusProgress?: FocusProgress } = {},
  ) => {
    // Ticking a set ends the typing in that row: drop the keyboard before the rest timer, the
    // effort sheet or the next exercise moves in. WebKit keeps the input focused across the
    // button tap, and a focused input with its keyboard gone is what leaves the tab bar
    // mid-screen on iOS (lib/viewport-guard.js).
    if (typeof document !== 'undefined') {
      const a = document.activeElement
      if (a instanceof HTMLElement && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) a.blur?.()
    }
    const m = modeAt(idx)
    const cardioEntry = m === 'cardio'
    let exJustDone = false,
      workoutDone = false,
      checked = false
    update((s) => {
      const e = s.active?.entries[idx]
      const sets = e?.sets
      const was = sets?.[i]
      if (!s.active || !e || !sets || !was) return
      // A per-side tick flips just that side; the row's own `done` (both sides) is then
      // recomputed by toggleSide, so every completion check below still reads a single boolean.
      const row = side ? toggleSide(was, side) : was
      if (side) sets[i] = row
      else row.done = !row.done
      checked = !!row.done
      // When the work happened, for the session's end (lib/finish-workout.js sessionEnd).
      if (!editing && (side ? row.sides?.[side]?.done : checked)) row.at = Date.now()
      // A finished row has no use for a plan set aside by a hold that did not finish.
      if (checked && row.planSec != null) delete row.planSec
      if (row.done && !editing) {
        // A set logged while paused (#976): you are back, and so is the clock.
        if (isPaused(s.active)) resumeWorkout(s.active)
        if (!quiet) {
          beep(S.sound, 1040, 0.12)
          vibrate(30)
        }
        // The unit that owns the ticked set — not the marked one. Since !92 the marker no longer
        // follows a finished exercise, and in list mode any exercise can be worked on, so judging
        // the marker's unit here declared the workout complete after one set elsewhere.
        const ownUnit = unitOf(units, idx)
        const unitDone = ownUnit.every((ui) => ((ui === idx ? e : A.entries[ui])?.sets ?? []).every((x) => x.done))
        if (unitDone) workoutDone = !nextUnfinishedUnit(A.entries, supersetUnits(A.entries), idx)
        if (sets.every((x) => x.done)) {
          exJustDone = true
          // topW is captured now; exWeights only at the finish (doFinishWorkout), so a typo you
          // correct before finishing, or a discarded workout, never becomes the remembered best.
          e.topW = bestWeightForEntry(e) || null
        }
      }
    }, true)
    if (editing) return
    if (checked && !quiet) cheerRecord(idx, i)
    if (workoutDone) workoutCompleteSheet()
    else if (exJustDone && cardioEntry) useUI.getState().toast('Cardio logged')
    else if (exJustDone && m === 'time') useUI.getState().toast('Hold logged')

    // One side of a per-side reps set ticked, the other still to go: the set's own rest when it
    // has one ("Rest after this set", #853), else the exercise's break between sides
    // (sideRestFor); none otherwise, as before.
    if (side && !checked) {
      const sets = useStore.getState().S.active?.entries[idx]?.sets
      const row = sets?.[i]
      const other = side === 'L' ? 'R' : 'L'
      if (sets && row?.sides?.[side]?.done && !row.sides[other]?.done) {
        const ownSec = ownSetRest(sets[setSpanAt(sets, i)[0]])
        // Untimed: restAfter and switchSec only count for a timed pair.
        const pause = sideRestFor(useStore.getState().S.active?.entries[idx]?.target, {
          timed: false,
          restAfter: 0,
          switchSec: 0,
          ownSec,
        })
        if (pause != null && pause > 0) startRest(pause, idx, { kind: 'switch', forSet: i })
      }
    }
    // Only progress beyond this exercise's high-water mark may navigate or change rest. This
    // prevents an uncheck/re-check of finished work from replaying the flow side effects.
    const fresh = useStore.getState().S.active
    const freshEntry = fresh?.entries[idx]
    if (fresh && checked && freshEntry) {
      const freshSets = freshEntry.sets ?? []
      const progress = setProgressHighWater(fresh.entries[idx], progressHighWater.current[idx] || 0)
      progressHighWater.current[idx] = progress.highWater

      const freshUnits = supersetUnits(fresh.entries)
      const freshUnit = freshUnits.find((u) => u.includes(idx))
      const freshUnitDone = !!freshUnit?.every((ui) => (fresh.entries[ui]?.sets ?? []).every((x) => x.done))
      const nextUnit = freshUnitDone ? nextUnfinishedUnit(fresh.entries, freshUnits, idx) : null
      const freshWorkoutDone = freshUnitDone && !nextUnit
      // The rest this set has earned: the exercise's own restSec when it set one, the global
      // timer when it did not, and the longest of the group's across a superset (issue #10).
      // Resolved once here so every branch below times the same break.
      // A pyramid set may carry its own rest, standing in for the exercise's (pyramidRestFor).
      const setRest = { idx, sec: pyramidRestFor(freshEntry.target, freshSets, i) }
      const restSec = restSecFor(fresh.entries, freshUnit || [idx], S.restSec, setRest)
      // A warm-up ramp set may rest shorter than a work set (the exercise's warmupRestSec, else the
      // profile's); the last ramp set, into the first work set, still gets the working rest.
      // A set given its own rest in its menu (#609) keeps it, whatever the exercise would rest.
      const ownRest = ownSetRest(freshSets[setSpanAt(freshSets, i)[0]])
      let restAfter = ownRest ?? warmupRestSecFor(freshEntry, i, restSec, useStore.getState().S.warmupRestSec)
      // The exercise is done and another follows: the rest into it may be a transition of its
      // own (D#487), the exercise's or the profile's. A set given its own rest still keeps that.
      if (ownRest == null && freshUnitDone && nextUnit) {
        const into = transitionRestFor(fresh.entries, freshUnit || [idx], useStore.getState().S.nextRestSec)
        if (into !== null) restAfter = into
      }
      // Fork: the card's Auto button pauses 15 s before the next hold (lib/auto-run.js).
      const autoRest = autoRunRestSec(useStore.getState().S, {
        unit: freshUnit || [idx],
        ownSetRest: ownRest,
        next: nextAutoHold(useStore.getState().S, timedAt),
      })
      if (autoRest != null) restAfter = autoRest

      // A re-check of finished work must not navigate or reopen a sheet, but it may still owe
      // you a rest — see restOnRecheck, and the other half of issue #3. A rest that already ran
      // out and only shows Ready is not running: it has nothing left to time. A paused one is
      // still the rest you are in, held on purpose, and a re-check leaves it as it is.
      if (!progress.isNew) {
        const rest = useUI.getState().timer
        if (
          restOnRecheck({ timerRunning: !!(rest && !rest.ready), unitDone: freshUnitDone, lastUnit: freshWorkoutDone })
        )
          startRest(restAfter, idx, {
            forSet: i,
            rest: restKindAfter({
              row: freshSets[i],
              unitDone: freshUnitDone,
              superset: (freshUnit?.length || 0) > 1,
            }),
          })
        return
      }

      // With finished exercises folding away in the list, the one you just finished does too: the
      // marker moves on to what is left, so the open unit is the next thing to do (Discord: "view
      // only what I have yet to do"). The scroll anchor holds what is on screen while it folds,
      // and revealCur brings the next exercise up if it was left low on the screen. Only on new
      // progress, never on a re-tick, and never in the other layouts, where the marker stays put.
      if (collapseOn && freshUnitDone && nextUnit && fresh.cur != null && freshUnit?.includes(fresh.cur)) {
        revealCur.current = true
        update((s) => {
          if (s.active) s.active.cur = nextUnit[0]
        })
      }

      // Between the two sides of one timed per-side set (a side plank's left, then its right):
      // a short "Switch sides" pause instead of the set's whole rest, which comes once both
      // sides are held (owner's call). A rest switched Off stays off.
      const rows = freshSets
      const sideOf = (r: SetRow | undefined) => (r && !isWarmupRow(r) ? r.side : null)
      const partner =
        sideOf(rows[i]) === 'L' && sideOf(rows[i + 1]) === 'R'
          ? rows[i + 1]
          : sideOf(rows[i]) === 'R' && sideOf(rows[i - 1]) === 'L'
            ? rows[i - 1]
            : null
      if (m === 'time' && partner && !partner.done) {
        const pause = sideRestFor(freshEntry.target, { timed: true, restAfter, switchSec: SWITCH_SIDES_SEC })
        if (pause != null && pause > 0) {
          startRest(pause, idx, { kind: 'switch', forSet: i })
          return
        }
        // "No timer" between sides: straight on to the other side, the set's rest still to come.
        if (freshEntry.target?.sideRestOff === true) {
          stopRest()
          return
        }
      }

      // Singleton units are ordinary exercises: they rest between sets and after the closing
      // one (also when the next exercise starts with warm-ups, #853), and never enter superset
      // navigation.
      // stopRest() first so a rest that belongs after this set replaces the one that was running.
      if (freshUnitDone) stopRest()
      if (!freshUnit || freshUnit.length <= 1) {
        if (restAfterSet({ unitDone: freshUnitDone, lastUnit: freshWorkoutDone }))
          startRest(restAfter, idx, {
            forSet: i,
            rest: restKindAfter({ row: freshSets[i], unitDone: freshUnitDone }),
          })
        onFocusProgress?.({ unitDone: freshUnitDone })
        return
      }

      const step = supersetFlowStep(fresh.entries, freshUnit, idx)
      if (!step) {
        onFocusProgress?.({ unitDone: freshUnitDone })
        return
      }
      if (step.unitDone) {
        if (nextUnit?.length) startRest(restAfter, idx, { forSet: i, rest: 'exercise' })
      } else {
        if (step.nextIdx != null)
          update((s) => {
            if (s.active && step.nextIdx != null) s.active.cur = step.nextIdx
          })
        if (step.roundDone) startRest(restAfter, idx, { forSet: i, rest: 'superset' })
      }
      onFocusProgress?.({ unitDone: freshUnitDone })
    }
  }
  // A tap that ticks a set whose weight or reps look mistyped (300 for 30, 8 for 80; see
  // lib/typo-check.js) asks first: what you tick becomes last time, the next target and maybe a
  // PR. Fix it leaves the set unticked to correct; Log as typed ticks it. Only a tick by hand in
  // a live session: never an untick, a hold's timer, or a saved workout being edited.
  const checkedToggle = (idx: number, i: number, side: Side | undefined, opts: { onFocusProgress?: FocusProgress }) => {
    // Held against the exercise's own numbers, in its own unit (#657).
    const live = useStore.getState().S
    const st: AppState = exView(live, live.active?.entries?.[idx]?.id ?? '') ?? live
    const e = st.active?.entries?.[idx]
    const row = side ? e?.sets?.[i]?.sides?.[side] : e?.sets?.[i]
    if (editing || !e?.id || !row || row.done || modeAt(idx) !== 'reps') return toggle(idx, i, side, opts)
    const last = lastEntryFor(st, e.id, e.rid)
    const odd = oddValues(row, bestsFor(st.workouts, e.id), {
      unit: st.unit,
      assisted: isAssisted(e.id),
      last: lastRowFor(last?.sets, e.sets, i, side),
    })
    if (!odd.length) return toggle(idx, i, side, opts)
    const kg = (v: number) => fmtNum(v) + ' ' + st.unit
    const say = ({ f, typed, ref, low }: (typeof odd)[number]) =>
      f === 'w'
        ? low
          ? `Weight: ${kg(typed)} is under a third of last time’s ${kg(ref)}.`
          : `Weight: ${kg(typed)} is more than twice your heaviest, ${kg(ref)}.`
        : low
          ? `Reps: ${typed} is under a third of last time’s ${ref}.`
          : `Reps: ${typed} is more than twice your most, ${ref}.`
    confirmSheet({
      title: 'Is that right?',
      message: odd.map(say).join(' '),
      confirmText: 'Fix it',
      cancelText: 'Log as typed',
      onCancel: () => toggle(idx, i, side, opts),
    })
  }
  // After the finished exercise folded away (toggle, above): the new current one is the next thing
  // to do, so if it now sits under the header or low on the screen with little more than its title
  // showing, it glides up under the header. Where it is already in reach the page stays put. Run
  // after a closing sheet has put the page back (the effort picker ticks the set as it closes).
  const revealCur = useRef(false)
  useEffect(() => {
    if (!revealCur.current) return
    revealCur.current = false
    if (!listMode) return
    return afterScrollRestore(() => {
      const el = listRef.current?.querySelector('.wl-unit.cur')
      if (!el || typeof el.getBoundingClientRect !== 'function') return
      const top = el.getBoundingClientRect().top
      const under = hdrRef.current?.getBoundingClientRect?.().bottom || 0
      const screen = window.innerHeight || 0
      if (!screen || (top >= under && top <= screen * 0.55)) return
      scrollToUnit(el, true)
    })
  }, [cur])
  // Brings a list unit to the top of the screen, under the pinned header. The header grows when
  // the name wraps and by the chip row, so the unit's scroll margin (index.css) is fed its height
  // as it is right now. A jump the eye should follow glides, unless the system asks for less motion.
  const scrollToUnit = (el: Element | null | undefined, glide = false) => {
    if (!el || typeof el.scrollIntoView !== 'function') return
    const hdrH = hdrRef.current?.offsetHeight
    if (hdrH) listRef.current?.style.setProperty('--whdr-h', hdrH + 'px')
    const still =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView(glide && !still ? { block: 'start', behavior: 'smooth' } : { block: 'start' })
  }
  // A tap on a chip at the top (#323). Cards and Focus show one unit, so the chip makes it the one
  // on screen: the marker moves because you asked it to, never on its own. The list already shows
  // every unit, so there the chip scrolls to it and lights up, and "Current" stays where it was,
  // the same as scrolling there by hand; the frame wait is the one opening the list uses (above).
  const pickChip = (chip: ExerciseChip) => {
    const first = chip.unit[0]
    if (first === undefined) return
    if (listMode) {
      setVisibleExercise(first)
      // A folded unit opens as you jump to it: you tapped it to see it.
      if (collapsed.has(chip.key)) setUnitOpen(chip.key, true)
      const go = () => scrollToUnit(listRef.current?.querySelector(`.wl-unit[data-unit-key="${chip.key}"]`), true)
      if (window.requestAnimationFrame) window.requestAnimationFrame(go)
      else window.setTimeout(go, 0)
      return
    }
    if (chip.unit.includes(cur)) return
    update((s) => {
      if (s.active) s.active.cur = first
    })
  }
  // What the session hits so far (#670). It rides at the end of the chip row, which is taller
  // than it and scrolls sideways anyway, so it costs no height; the header bar has no width to
  // spare on a phone (a second line under the name). With the chips off it sits in the header.
  const sessionMap = wc.muscleMap ? <SessionMapButton entries={A.entries} body={S.body} /> : null
  const chipRow =
    wc.exerciseChips && A.entries.length > 0 ? (
      <div className={'wchips-row ' + stylex.props(componentStyles.wchipsRow).className}>
        <WorkoutChips entries={A.entries} cur={listMode ? visibleExercise : cur} onPick={pickChip} />
        {sessionMap}
      </div>
    ) : null

  // Hardware keys (issue #133, lib/workout-keys.js): Space or Enter ticks the next set, ← and →
  // switch exercise. The listener is added once and calls the handler of the latest render, so
  // toggle() and navigateUnit() always see the session as it is now.
  const tabbed = useRef(false)
  const onKey = useRef<((event: KeyboardEvent) => boolean) | null>(null)
  // In the list the "current" exercise can be off screen. A key that moves it brings it into
  // view the way opening the list does; ticking and tapping never scroll it (see above).
  const showCurrent = () => {
    if (!listMode) return
    const scroll = () => scrollToUnit(listRef.current?.querySelector('.wl-unit.cur'))
    // After the render that moves the marker, as the effect above waits for its frame.
    if (window.requestAnimationFrame) window.requestAnimationFrame(scroll)
    else window.setTimeout(scroll, 0)
  }
  const tickNext = () => {
    // A hold being timed: the key is its "Done", which logs what was actually held, once the
    // hold has run past its first moments (HOLD_KEY_GRACE_MS).
    const work = useUI.getState().work
    if (work) {
      if (Date.now() - (work.endsAt - work.total * 1000) >= HOLD_KEY_GRACE_MS) useUI.getState().finishWorkEarly()
      return true
    }
    const fresh = useStore.getState().S.active
    const next = nextOpenSet(fresh?.entries, fresh?.cur)
    if (!next) return true
    // The exercise on screen is finished: this press brings up the next one, and the one after
    // ticks its set. A key never logs a set for an exercise that was not in front of you.
    if (!next.current) {
      focusUnit(next.idx)
      showCurrent()
      return true
    }
    // A timed set is started rather than ticked, as its play button does; the timer ticks it.
    if (!next.side && modeAt(next.idx) === 'time') startTimed(next.idx, next.i)
    else checkedToggle(next.idx, next.i, next.side, {})
    return true
  }
  onKey.current = (event) => {
    // A sheet on top owns the keyboard (Escape closes it, Enter confirms in it).
    if (useUI.getState().sheets.length) return false
    const action = workoutKeyAction(event, { tabbed: tabbed.current, rtl: document.documentElement.dir === 'rtl' })
    if (!action) return false
    event.preventDefault()
    if (action !== 'tick') {
      navigateUnit(action === 'next' ? 1 : -1)
      showCurrent()
      return true
    }
    return tickNext()
  }
  useEffect(() => {
    // A Space that ticked must not also press the button a click left focus on. Preventing the
    // keydown is enough for Chrome; Firefox presses a button on the keyup, so that goes too.
    let spaceTaken = false
    const down = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        tabbed.current = true
        return
      }
      const taken = onKey.current?.(event) === true
      if (event.key === ' ') spaceTaken = taken
    }
    const up = (event: KeyboardEvent) => {
      if (event.key === ' ' && spaceTaken) {
        spaceTaken = false
        event.preventDefault()
      }
    }
    const pointer = () => {
      tabbed.current = false
    }
    document.addEventListener('keydown', down)
    document.addEventListener('keyup', up)
    document.addEventListener('pointerdown', pointer, true)
    return () => {
      document.removeEventListener('keydown', down)
      document.removeEventListener('keyup', up)
      document.removeEventListener('pointerdown', pointer, true)
    }
  }, [])

  // Live-presence heartbeat so the admin dashboard can show who's training now. Signed-in only —
  // guests have no server session. Reads fresh state each tick so progress stays current.
  useEffect(() => {
    // The tour's practice workout is nobody's training: the dashboard never hears of it.
    if (!useStore.getState().user || editing || useStore.getState().tourSandbox) return
    let stopped = false
    const ping = (active: boolean) => {
      const A2 = useStore.getState().S.active
      if (!A2) return
      const u = supersetUnits(A2.entries)
      const c = Math.min(A2.cur ?? NaN, Math.max(0, A2.entries.length - 1))
      const ui = u.findIndex((x) => x.includes(c))
      const tot = setUnitsTotal(A2.entries)
      api('/api/activity', {
        method: 'POST',
        body: JSON.stringify({
          active,
          name: A2.name,
          exIdx: ui + 1,
          exTotal: u.length,
          setsDone: setsDoneActive(A2),
          setsTotal: tot,
          startedAt: A2.start,
        }),
      }).catch(() => {})
    }
    // The cleanup below runs on in-app navigation only. A closed tab, or a home-screen app swiped
    // away or killed by the phone, unmounts nothing, so "training now" kept the athlete until the
    // server's presence expiry, 70 s after they had gone. So the page going away sends the "left"
    // signal itself, and says why: `closed` on pagehide, which the server acts on at once, and
    // `hidden` on visibilitychange, because iOS kills a hidden home-screen app without a pagehide.
    // The server keeps a `hidden` athlete listed for 45 s and a heartbeat cancels it, so a hidden
    // page that keeps running (a phone locked between sets) goes on heartbeating and never blinks
    // off the list; a home-screen app swiped away sends nothing after `hidden` and is gone in 45 s. Each
    // is sent once per hide, re-armed by a heartbeat; the pagehide of a close that went hidden
    // first still sends `closed`, and nothing follows `closed`. A page shown again heartbeats at once.
    let sent: 'hidden' | 'closed' | null = null
    const live = () => {
      sent = null
      ping(true)
    }
    const leave = (reason: 'hidden' | 'closed') => {
      if (sent === 'closed' || sent === reason) return
      sent = reason
      beacon('/api/activity', { active: false, reason })
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') leave('hidden')
      else if (sent && !stopped) live()
    }
    const onHide = () => leave('closed')
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted && sent && !stopped) live()
    }
    live()
    const iv = setInterval(() => {
      if (!stopped) live()
    }, 20000)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)
    return () => {
      stopped = true
      clearInterval(iv)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('pageshow', onShow)
      // best-effort "left" signal: the beacon survives a tab close, fetch covers in-app nav
      beacon('/api/activity', { active: false, reason: 'navigated' })
      api('/api/activity', { method: 'POST', body: JSON.stringify({ active: false, reason: 'navigated' }) }).catch(
        () => {},
      )
    }
  }, [])

  return (
    <WorkoutScrollAnchor enabled={collapseOn} collapsed={[...collapsed].join(',')}>
      {/* In list mode the whole session scrolls under the header, so the header (name, clock,
        set counter, discard/finish, progress) stays pinned — the one thing you want in view
        while you are somewhere in the middle of a long stack. Cards mode never scrolls far. */}
      <div className={'whdr' + (listMode ? ' stick' : '')} ref={hdrRef}>
        {/* ⌄ leaves the screen and keeps the session running (the tab bar's Resume brings it back);
        in the editor of a saved workout it is the ✕ that closes the editor. Finish is a labelled pill
        rather than a check that looked like a set tick: it opens the Finish sheet (Finish and save,
        Discard, the only way to discard, #751), the editor's Save saves at once. */}
        <div className="hdr whdr-bar">
          {editing ? (
            <button
              className="iconbtn"
              aria-label="Close editor"
              title="Close editor"
              onClick={() => exitWorkoutEdit()}
            >
              <Icon name="xmark" />
            </button>
          ) : (
            <button className="iconbtn" aria-label="Minimize" title="Minimize" onClick={() => nav('/home')}>
              <Icon name="chevronDown" />
            </button>
          )}
          <div className={'whdr-mid ' + stylex.props(componentStyles.whdrMid).className}>
            <div className={'whdr-name ' + stylex.props(styles.whdrName).className}>{A.name}</div>
            <div className="sub">
              {A.backfill || editing ? (
                fmtDate(A.d, true)
              ) : (
                <>
                  {paused && (
                    <span className={'whdr-paused ' + stylex.props(styles.whdrPaused).className}>Paused </span>
                  )}
                  <Elapsed start={A.start ?? 0} pausedAt={A.pausedAt} />
                </>
              )}{' '}
              · {`${done + '/' + total} sets`}
            </div>
            {gymShown &&
              (gymSwitchable ? (
                <button type="button" className="whdr-gym" onClick={openGymMenu} aria-label={`Gym: ${gymShown}`}>
                  <Icon name="house" />
                  {gymShown}
                </button>
              ) : (
                <span className="whdr-gym">
                  <Icon name="house" />
                  {gymShown}
                </span>
              ))}
          </div>
          {!chipRow && sessionMap}
          <button
            className="iconbtn"
            data-tour="workout-more"
            aria-label="Workout options"
            title="Workout options"
            onClick={openViewMenu}
          >
            <Icon name="more" />
          </button>
          <button
            className="btn primary pill whdr-finish"
            data-tour="finish"
            aria-label={editing ? 'Save changes' : undefined}
            onClick={() => (editing ? finishWorkout() : finishWorkoutSheet({ onDiscard: discardWorkout }))}
          >
            {editing ? 'Save' : 'Finish'}
          </button>
        </div>
        {/* The volume so far rides at the end of the progress bar (#774): one line that never wraps,
        so a growing number cannot reflow the header the way a third item in the line above did
        on a 320 px phone. */}
        {weighable ? (
          <div className="wprog-row">
            <div className="wprog">
              <i style={{ width: (total ? (done / total) * 100 : 0) + '%' }} />
            </div>
            <span className={'wvol ' + stylex.props(styles.wvol).className} data-session-volume>
              {fmtVol(vol, S.unit)}
            </span>
          </div>
        ) : (
          <div className="wprog">
            <i style={{ width: (total ? (done / total) * 100 : 0) + '%' }} />
          </div>
        )}
        {/* In the list the chips ride in the pinned header, so any exercise is one tap away from
        anywhere in a long stack. */}
        {listMode && chipRow}
      </div>
      {/* Paused (#976): said plainly, with the one thing to do about it. Set a set done and it resumes too. */}
      {paused && (
        <div className={'wpause ' + stylex.props(styles.wpause).className} role="status">
          <span className={'wpause-i ' + stylex.props(styles.wpauseI).className} aria-hidden="true">
            <Icon name="pause" />
          </span>
          <div className={'wpause-m ' + stylex.props(styles.wpauseM).className}>
            <div className={'wpause-t ' + stylex.props(styles.wpauseT).className}>Workout paused</div>
            <div className="small muted">The clock and the rest wait for you.</div>
          </div>
          <Button variant="primary" size="sm" icon="play" onClick={togglePause} style={{ width: 'auto', flex: 'none' }}>
            Resume
          </Button>
        </div>
      )}
      {editing && <p className="muted small">Editing a saved workout. Date and duration stay unchanged.</p>}
      {A.backfill && (
        <div className="muted small" style={{ marginBottom: 8 }}>
          Logging a past workout, so no rest timers.
        </div>
      )}
      {/* A note pinned at this gym for every workout here (journal → Pin at a gym): the locker code, "squat rack 3 wobbles". */}
      {sessionPin && (
        <div className="exnote gym-pin wk-gym-pin" role="note">
          <Icon name="mapPin" style={{ fontSize: 'var(--fs-footnote)', marginInlineEnd: 5, verticalAlign: '-2px' }} />
          <b>{sessionPin.gym.name || 'My gym'}:</b> {sessionPin.text}
        </div>
      )}

      {A.entries.length ? (
        listMode ? (
          <div className="workout-list" data-testid="workout-list" ref={listRef}>
            {units.map((u, ui) => {
              const head = u[0] ?? 0 // a unit always has a first exercise (supersetUnits)
              const multi = u.length > 1
              const isCur = u.includes(cur)
              const isCollapsed = collapsed.has(u.join('-'))
              // Finished and tapped open again: it says it can fold back, and does on a tap.
              const reopened = collapseOn && !isCur && !isCollapsed && opened.has(u.join('-')) && finished(u)
              return (
                <section
                  key={u.join('-')}
                  className={'wl-unit' + (isCur ? ' cur' : '')}
                  data-exidx={u[0]}
                  data-unit-key={u.join('-')}
                >
                  <div className={'wl-hd ' + stylex.props(styles.wlHd).className}>
                    <span className="muted small">
                      {multi ? `Superset ${ui + 1} / ${units.length}` : `Exercise ${ui + 1} / ${units.length}`}
                    </span>
                    <span className="row" style={{ gap: 6 }}>
                      {/* One of each per exercise down the list, so each says which (P4): "Exercise 2 / 5: Set current". */}
                      {reopened && (
                        <button
                          className="chip"
                          aria-expanded="true"
                          aria-controls={'workout-unit-' + u.join('-')}
                          aria-label={nameIn(
                            multi ? `Superset ${ui + 1} / ${units.length}` : `Exercise ${ui + 1} / ${units.length}`,
                            'Fold away',
                          )}
                          onClick={() => setUnitOpen(u.join('-'), false)}
                        >
                          Fold away
                        </button>
                      )}
                      {isCur ? (
                        <span className="tag acc">Current</span>
                      ) : (
                        <button
                          className="chip"
                          aria-label={nameIn(
                            multi ? `Superset ${ui + 1} / ${units.length}` : `Exercise ${ui + 1} / ${units.length}`,
                            'Set current',
                          )}
                          onClick={() => focusUnit(head)}
                        >
                          Set current
                        </button>
                      )}
                    </span>
                  </div>
                  <div id={'workout-unit-' + u.join('-')}>
                    {!isCollapsed && <CircuitCard unit={u} />}
                    {/* One line per exercise, and the line is the way back in: a tap opens the sets again
                to fix a number, without making it the current exercise. */}
                    {isCollapsed ? (
                      <button
                        type="button"
                        className="wl-summary"
                        aria-expanded="false"
                        title="Show the sets"
                        onClick={() => setUnitOpen(u.join('-'), true)}
                      >
                        {u.map((idx) => (
                          <span key={idx} className="row between" style={{ gap: 8 }}>
                            <span
                              className={exerciseNameClass(exOr(A.entries[idx]?.id ?? ''))}
                              style={{ fontWeight: 600 }}
                            >
                              {exerciseNameFor(exOr(A.entries[idx]?.id ?? ''))}
                            </span>
                            <span className="tag acc nocap">
                              <Icon name="check" />
                              {`${A.entries[idx]?.sets?.length ?? 0} sets`}
                            </span>
                          </span>
                        ))}
                      </button>
                    ) : multi ? (
                      <div className="ss-card">
                        <div
                          className={'ss-hd ' + stylex.props(styles.ssHd).className}
                          style={{ justifyContent: 'space-between' }}
                        >
                          <span className="row" style={{ gap: 5 }}>
                            <Icon name="link" />
                            {ssTitle(u)}
                          </span>
                          <Button
                            size="xs"
                            variant="ghost"
                            icon="link"
                            title="Unpair"
                            aria-label={nameIn(`Superset ${ui + 1} / ${units.length}`, 'Unpair')}
                            onClick={() => unpairAt(head)}
                          >
                            Unpair
                          </Button>
                        </div>
                        {u.map((idx, k) => {
                          const entry = A.entries[idx]
                          return (
                            <div key={idx} ref={(el) => bindExRef(entry, el)} className="ss-ex" data-exidx={idx}>
                              {k > 0 && <div className={'ss-amp ' + stylex.props(styles.ssAmp).className}>+</div>}
                              <ExerciseBlock
                                entryIdx={idx}
                                compact
                                dense={dense}
                                onSetRowRef={(setIdx, el) => bindSetRef(entry, setIdx, el)}
                                {...blockProps(idx)}
                              />
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <ExerciseBlock
                        entryIdx={head}
                        dense={dense}
                        listed
                        onPairPrev={head > 0 ? () => pairAt(head - 1, head) : null}
                        onPairNext={head < A.entries.length - 1 ? () => pairAt(head, head + 1) : null}
                        {...blockProps(head)}
                      />
                    )}
                  </div>
                </section>
              )
            })}
          </div>
        ) : (
          <>
            {/* The chips stand in for "Exercise 2 / 5": the number is on the current chip, and the
          others say what is done and what is waiting (#323). */}
            {chipRow || (
              <div className="muted small" style={{ marginBottom: 6 }}>
                {isSuperset ? `Superset ${unitIdx + 1} / ${units.length}` : `Exercise ${unitIdx + 1} / ${units.length}`}
              </div>
            )}
            {/* A circuit's clock: one tap opens the full-screen player (components/CircuitPlayer.jsx). */}
            <CircuitCard unit={unit} />
            <SwipeCards
              index={unitIdx}
              count={units.length}
              revision={A}
              timerKey={timerKey}
              workKey={workKey}
              onNavigate={navigateUnit}
              renderPreview={(direction) => {
                // The card slid in shows what the card itself will: in the editor, no hold to start
                // and no plates to load; in a session, the progression line, or the card grows by it
                // the moment it lands. It gets the card's own wiring for that — the preview is inert,
                // so none of it can be pressed. That includes a superset's header with its Unpair, and a
                // lone exercise's "Make superset" buttons when Settings shows them: without them the
                // header's words moved over, or the card grew by a row, as it landed.
                const adjacent = units[stepUnitIndex(A.entries, units, unitIdx, direction, skipDone)] || []
                const head = adjacent[0]
                if (head === undefined) return null
                return adjacent.length > 1 ? (
                  <div className="ss-card">
                    <div
                      className={'ss-hd ' + stylex.props(styles.ssHd).className}
                      style={{ justifyContent: 'space-between' }}
                    >
                      <span className="row" style={{ gap: 5 }}>
                        <Icon name="link" />
                        {ssTitle(adjacent)}
                      </span>
                      <Button size="xs" variant="ghost" icon="link" title="Unpair" onClick={() => unpairAt(head)}>
                        Unpair
                      </Button>
                    </div>
                    {adjacent.map((idx, k) => (
                      <div key={idx} className="ss-ex" data-exidx={idx}>
                        {k > 0 && <div className={'ss-amp ' + stylex.props(styles.ssAmp).className}>+</div>}
                        <ExerciseBlock entryIdx={idx} compact {...blockProps(idx)} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <ExerciseBlock
                    entryIdx={head}
                    onPairPrev={head > 0 ? () => pairAt(head - 1, head) : null}
                    onPairNext={head < A.entries.length - 1 ? () => pairAt(head, head + 1) : null}
                    {...blockProps(head)}
                  />
                )
              }}
            >
              {focusMode ? (
                <FocusView
                  entryIdx={cur}
                  unit={unit}
                  onSelectEntry={selectFocusEntry}
                  onAdvanceUnit={advanceFocusUnit}
                  pointerEpoch={focusPointerEpoch.current}
                  onPairPrev={onPairPrev}
                  onPairNext={onPairNext}
                  onUnpair={() => unpairAt(cur)}
                  {...blockProps(cur)}
                />
              ) : isSuperset ? (
                <div className="ss-card">
                  <div
                    className={'ss-hd ' + stylex.props(styles.ssHd).className}
                    style={{ justifyContent: 'space-between' }}
                  >
                    <span className="row" style={{ gap: 5 }}>
                      <Icon name="link" />
                      {ssTitle(unit)}
                    </span>
                    <Button size="xs" variant="ghost" icon="link" title="Unpair" onClick={() => unpairAt(cur)}>
                      Unpair
                    </Button>
                  </div>
                  {unit.map((idx, k) => {
                    const entry = A.entries[idx]
                    return (
                      <div key={idx} ref={(el) => bindExRef(entry, el)} className="ss-ex" data-exidx={idx}>
                        {k > 0 && <div className={'ss-amp ' + stylex.props(styles.ssAmp).className}>+</div>}
                        <ExerciseBlock
                          entryIdx={idx}
                          compact
                          onSetRowRef={(setIdx, el) => bindSetRef(entry, setIdx, el)}
                          {...blockProps(idx)}
                        />
                      </div>
                    )
                  })}
                </div>
              ) : (
                <ExerciseBlock entryIdx={cur} onPairPrev={onPairPrev} onPairNext={onPairNext} {...blockProps(cur)} />
              )}
            </SwipeCards>
          </>
        )
      ) : (
        <div className="empty">
          <div className="ico">
            <Icon name="shuffle" />
          </div>
          Freestyle workout. Add your first exercise and off you go.
        </div>
      )}

      <div style={{ height: 12 }} />
      {!listMode && (
        <div className="row">
          <Button icon="chevronLeft" disabled={unitIdx <= 0} onClick={() => navigateUnit(-1)}>
            Prev
          </Button>
          <Button
            trailingIcon="chevronRight"
            disabled={unitIdx < 0 || unitIdx >= units.length - 1}
            onClick={() => navigateUnit(1)}
          >
            Next
          </Button>
        </div>
      )}
      {!listMode && <div style={{ height: 10 }} />}
      {wc.exerciseButtons && listMode && A.entries.length > 0 && (
        <div className="muted small" style={{ marginBottom: 6 }}>
          {`Move, swap and remove below act on the exercise marked ${'Current'}.`}
        </div>
      )}
      {/* The end of the workout (redesign 1.4.5, P3): adding an exercise and the session's note are
        one inset list of two rows, not two centred text buttons 40px apart, so the finish button
        under them is the one thing that stands out. Wrapping up is when you know how the session
        went, so the note sits here with the finish rather than in the header. */}
      <div className={'sect-b ' + stylex.props(componentStyles.end).className}>
        <button
          type="button"
          className={'lrow tap ' + stylex.props(componentStyles.endAccent).className}
          onClick={addExercise}
        >
          <Icon
            name="plusCircle"
            className={stylex.props(componentStyles.endIcon, componentStyles.endAccent).className}
          />
          <span className="lrow-m">
            <span className="lrow-t">Add exercise</span>
          </span>
        </button>
        <button
          type="button"
          className={'lrow tap ' + stylex.props(componentStyles.endNoteRow).className}
          onClick={sessionNoteSheet}
        >
          <Icon
            name="note"
            className={stylex.props(componentStyles.endIcon, !!A.note && componentStyles.endNoteIcon).className}
          />
          <span className="lrow-m">
            <span className="lrow-t">{A.note ? 'Edit session note' : 'Add session note'}</span>
            {A.note && <span className={'lrow-s ' + stylex.props(componentStyles.endNote).className}>{A.note}</span>}
          </span>
          <Icon name="chevronRight" className="lrow-c" />
        </button>
      </div>
      {wc.exerciseButtons && A.entries.length > 0 && (
        <>
          <div style={{ height: 6 }} />
          <div className="row">
            <Button
              size="sm"
              icon="chevronUp"
              aria-label="Move up"
              disabled={working || !canMoveActiveWorkoutUnit(A, cur, -1)}
              onClick={() => moveCurrentUnit(-1)}
            >
              Move up
            </Button>
            <Button
              size="sm"
              trailingIcon="chevronDown"
              aria-label="Move down"
              disabled={working || !canMoveActiveWorkoutUnit(A, cur, 1)}
              onClick={() => moveCurrentUnit(1)}
            >
              Move down
            </Button>
          </div>
          <div style={{ height: 6 }} />
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Button
              size="sm"
              icon="swap"
              aria-label="Swap exercise"
              disabled={working}
              onClick={() => swapExercise(cur)}
            >
              Swap exercise
            </Button>
          </div>
          <div style={{ height: 6 }} />
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Button
              size="sm"
              icon="minus"
              style={{ color: 'var(--red)' }}
              disabled={working}
              onClick={removeExerciseSheet}
            >
              Remove exercise
            </Button>
          </div>
        </>
      )}
      <div style={{ height: 16 }} />
      {/* Finish is a full-width primary button once every set is done; before that it is the quiet
        "Finish workout early" line, since the header's Finish already covers the early way out. */}
      {(() => {
        const exDone = A.entries.filter((e) => e.sets?.length && e.sets.every((s) => s.done)).length
        const allDone = A.entries.length > 0 && exDone === A.entries.length
        return (
          <button className={allDone ? 'btn primary' : 'btn ghost dim'} onClick={finishWorkout}>
            {editing
              ? 'Save changes'
              : allDone
                ? 'Finish workout'
                : `Finish workout early · ${exDone + '/' + A.entries.length} exercises`}
          </button>
        )
      })()}
      <div className={'workout-end-spacer ' + stylex.props(styles.workoutEndSpacer).className} />
    </WorkoutScrollAnchor>
  )
}

// Workouts whose circuit player already opened by itself (ActiveWorkout), so closing it sticks.
const circuitAutoOpened = new Set()

// The swipe hint's quiet moment (see the hint in the screen below): the last touch anywhere.
const HINT_DELAY_MS = 600
export const HINT_QUIET_MS = 2500
let lastTouchAt = 0
if (typeof document !== 'undefined')
  document.addEventListener(
    'pointerdown',
    () => {
      lastTouchAt = Date.now()
    },
    true,
  )
// Test seam: a fresh launch, nobody has touched anything yet.
export function _resetHintQuiet() {
  lastTouchAt = 0
}

export default function Workout() {
  const active = useStore((s) => s.S.active)
  return active ? <ActiveWorkout A={active} /> : <StartChooser />
}
