import { tempoSheet } from '../Tempo.tsx'
import { normalizeTempo, repSec } from '../../lib/tempo.ts'
import { useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { exView, viewTarget, storedTarget } from '../../lib/ex-unit.ts'
import { EXIDX, isCardio, isBodyweightEq } from '../../lib/exercises.ts'
import { fmtNum } from '../../lib/format.ts'
import {
  defaultConfig,
  pickedExerciseConfig,
  modeOf,
  isBw,
  isPerSide,
  sideReps,
  MAX_PLANNED_WARMUPS,
  type SlotCfg,
} from '../../lib/history.ts'
import { descFor, useExerciseDetails } from '../../lib/exercise-details.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import Media from '../Media.tsx'
import Stepper from '../Stepper.tsx'
import { durationSheet } from '../DurationWheel.tsx'
import { withBackups } from '../../lib/routine-backups.ts'
import { REST_MAX, fmtRest, restWheelValue } from '../../lib/duration.ts'
import Icon from '../Icon.tsx'
import { usesBands, withBandEx, setBandsOf, toggleSetBand } from '../../lib/bands.ts'
import { BandChips } from '../Bands.tsx'
import { Button, Switch, Segmented, SelectRow, Row } from '../ui.tsx'
import { isBellEx, dbLoadOf, dbLoadFor, canHaveStack } from '../../lib/dumbbells.ts'
import { policyFor, profileRule, MAX_BW_SETS, DENSITY_FLOOR } from '../../lib/progression.ts'
import { normalizeRepRange } from '../../lib/rep-range.ts'
import { isBackoff } from '../../lib/backoff.ts'
import {
  isPyramid,
  normalizePyramid,
  normalizePyramidRest,
  normalizePyramidWeight,
  pyramidFromFlat,
  flatFromPyramid,
  pyramidLabel,
  PYRAMID_MAX,
  MAX_PYRAMID_SETS,
  PYRAMID_PRESETS,
} from '../../lib/pyramid.ts'
import { speedUnitOf, toSpeed, fromSpeed } from '../../lib/speed.ts'
import {
  clampIncline,
  inclineFits,
  INCLINE_MAX,
  INCLINE_STEP,
  clampLevel,
  levelFits,
  LEVEL_MAX,
} from '../../lib/incline.ts'
import { ownExerciseRest } from '../../lib/supersetFlow.ts'
import WarmupConfig from '../WarmupConfig.tsx'
import { warmupModeOf, ownRowsOf } from '../../lib/warmup-ramp.ts'
import type { ExerciseMode, Intensifier, Routine } from '../../lib/domain-types.ts'
import { BackupsSheet } from './BackupsSheet.tsx'
import { BarWeightEditor } from './config/BarWeightEditor.tsx'
import { DbLoadPicker } from './config/DbLoadPicker.tsx'
import { ExUnitRow } from './config/ExUnitRow.tsx'
import { GymSplitRow } from './config/GymSplitRow.tsx'
import {
  backoffOffered,
  climbsRange,
  type ConfigDraft,
  type Freestyle,
  intensifierToSave,
  ProgressionFields,
  progressionStepIsValid,
  progressionStepOf,
  setsMaxOf,
  weightlessOf,
} from './config/ProgressionFields.tsx'
import { StackEditor } from './config/StackEditor.tsx'
import { customExSheet } from './solid-sheets-lazy.ts'
import { detailTags } from './detail/detail-tags.ts'
import { FavButton } from './detail/FavButton.tsx'
import { menuSheet } from './MenuSheet.tsx'
import { type Ex, isMissing, ownEx, S, ui, update } from './shared/store.ts'

// The most a plan row can ask for. A typo of 999 sets saved as it was and the next workout drew
// 999 rows (41,000 nodes, 1.6 s per tick, QA 1.4.5); these are the limits a logged workout has
// anyway (lib/log-workout.ts LOG_LIMITS). Typing more settles on the limit when the field is left.
const PLAN_MAX_SETS = 50
const PLAN_MAX_REPS = 1000
interface ExConfigProps {
  ex: Ex
  /** The slot being edited, in the profile's unit. */
  existing?: SlotCfg | null
  /** Gets the config to save, in the profile's unit. */
  onSave: (cfg: SlotCfg) => void
  onDelete?: (() => void) | null
  onReplace?: (() => void) | null
  close: () => void
  routine?: Routine | null
  /** What a new slot opens at when there is no `existing`. */
  initial?: SlotCfg | null
  saveLabel?: string
  backupsEditable?: boolean
  freestyle?: Freestyle
}
function ExConfig({
  ex,
  existing,
  onSave,
  onDelete,
  onReplace,
  close,
  routine,
  initial,
  saveLabel,
  backupsEditable,
  freestyle,
}: ExConfigProps) {
  useExerciseDetails() // the description arrives in its own chunk
  // Shown and typed in the exercise's own weight unit when it has one (#657, lib/ex-unit.ts); the
  // config it opened with and the one it saves are in the profile's.
  const live = useStore((s) => s.S)
  const st = exView(live, ex.id)
  // No warm-up rest of its own: the profile's (Settings > Workout) when it has one, else the work rest.
  const warmAll = typeof st.warmupRestSec === 'number' ? st.warmupRestSec : null
  const warmLikeAll =
    warmAll === null ? 'Like the work sets' : `Default (${warmAll > 0 ? fmtRest(warmAll) : 'No timer'})`
  // And the rest into the next exercise (D#487): the profile's, else like the work sets.
  const nextAll = typeof st.nextRestSec === 'number' ? st.nextRestSec : null
  const nextLikeAll =
    nextAll === null ? 'Like the work sets' : `Default (${nextAll > 0 ? fmtRest(nextAll) : 'No timer'})`
  // A hold's switch-sides pause when it has none of its own (Workout.tsx SWITCH_SIDES_SEC).
  const sideDefault = `Default (${fmtRest(10)})`
  // No rest of its own: the default rest timer's, which may itself be off.
  const restLikeAll = `Default (${fmtRest(st.restSec)})`
  // A catalogue cardio exercise logs intervals by default, but it can be counted in sets x reps
  // or timed like any other (#678). A saved duration/speed plan keeps its cardio form even after
  // the catalogue moved its exercise out of cardio (jumping jacks, #717).
  const speedUnit = speedUnitOf(st)
  const seedStored = existing || initial || pickedExerciseConfig(ex.id, undefined, live)
  const seed = viewTarget(live, ex.id, seedStored)
  const cardioEx = isCardio(ex.id) || modeOf({ ...seed, id: ex.id }) === 'cardio'
  const [c, setC] = useState<ConfigDraft>(() => {
    const cfg: SlotCfg = { ...seed }
    // A session's target carries the meaning of its dumbbell weight as a stamp (lib/dumbbells.ts);
    // one that only repeats the exercise's own default is not the slot's choice, so it is not kept.
    if (cfg.dbLoad != null && dbLoadOf(cfg.dbLoad) === dbLoadFor(st, ex.id)) delete cfg.dbLoad
    return climbsRange(policyFor({ ...cfg, id: ex.id }, routine, modeOf({ ...cfg, id: ex.id }), profileRule(st)))
      ? { ...cfg, ...normalizeRepRange(cfg.reps, cfg.repsMin, isPerSide(cfg) ? 2 : 1) }
      : cfg
  })
  // Cardio keeps its own duration+speed form; the reps/time choice (issue #16) is offered for
  // everything else, which is where the gap was — planks, hangs, wall sits, loaded carries.
  // A cardio exercise gets Cardio as a third choice, and a slot that picked Reps or Time says so
  // in its `mode` (modeOf reads it before the body part).
  const mode = modeOf({ ...c, id: ex.id })
  const cardio = cardioEx && mode === 'cardio'
  const [showOther, setShowOther] = useState(false)
  // Both default from the dataset and are then whatever the config says — see isBw.
  const bw = !cardio && isBw({ ...c, id: ex.id })
  const perSide = isPerSide(c)
  // Bands per set (lib/bands.ts): the exercise's own say lives in S.bandEx, for every slot of it.
  const bandsByEq = usesBands({}, ex.id)
  const bandsOn = mode === 'reps' && usesBands(live, ex.id)
  const setBandsOn = (on: boolean) =>
    update((s) => {
      s.bandEx = withBandEx(s.bandEx, ex.id, on, bandsByEq)
    })
  // What a warm-up rests without one of its own, for its wheel to open on (#735): the profile's,
  // else the work sets' (lib/supersetFlow.ts warmupRestSecFor).
  const warmApplies = warmAll !== null ? warmAll : (ownExerciseRest(c) ?? st.restSec)
  // Pyramid sets: one rep target per set, in place of the flat Sets × Reps (CONTEXT.md).
  const pyramid = mode === 'reps' && isPyramid({ ...c, mode })
  // The planned intensifier's own fields, on the kind it is.
  const patchDrop = (p: Partial<Extract<Intensifier, { type: 'dropset' }>>) =>
    setC((x) => (x.intensifier?.type === 'dropset' ? { ...x, intensifier: { ...x.intensifier, ...p } } : x))
  const patchRestPause = (p: Partial<Extract<Intensifier, { type: 'restpause' }>>) =>
    setC((x) => (x.intensifier?.type === 'restpause' ? { ...x, intensifier: { ...x.intensifier, ...p } } : x))
  const patchCluster = (p: Partial<Extract<Intensifier, { type: 'cluster' }>>) =>
    setC((x) => (x.intensifier?.type === 'cluster' ? { ...x, intensifier: { ...x.intensifier, ...p } } : x))
  const setPyramidAt = (i: number, v: number | 'max') =>
    setC((x) => ({ ...x, pyramid: (x.pyramid || []).map((p, j) => (j === i ? v : p)) }))
  // Freestyle follows no rule unless one is picked on the exercise mid-workout (ProgressionFields, #910).
  const ruleless = !routine && (freestyle === 'add' || (freestyle === 'edit' && !c.prog))
  const progressionPolicy = ruleless ? 'off' : policyFor({ ...c, id: ex.id }, routine, mode, profileRule(st))
  const progressionStepInvalid = !progressionStepIsValid(
    progressionStepOf(c, mode, ex, st.unit),
    progressionPolicy,
    c.backoff === true && backoffOffered(c, mode, ex, bw),
    weightlessOf(c, mode, bw),
  )
  const activePolicy = progressionPolicy
  // Both climb a range: the flat Reps stepper gives way to "Reps from" / "Reps up to".
  const ranged = mode === 'reps' && climbsRange(activePolicy)
  const triple = mode === 'reps' && activePolicy === 'triple'
  // Keep whatever the other mode already had (sets, weight) and fill only what is missing.
  const setMode = (m: ExerciseMode) =>
    setC((x) => {
      // Intervals and sets count different things: crossing into or out of cardio starts from the
      // new mode's own count instead of 1 set of 10 jumping jacks.
      const { sets: _sets, ...rest } = x
      const crossing = (m === 'cardio') !== (modeOf({ ...x, id: ex.id }) === 'cardio')
      const next = { ...defaultConfig(ex.id, m, S()), ...(crossing ? rest : x), mode: m }
      return m === 'reps' && climbsRange(policyFor({ ...next, id: ex.id }, routine, 'reps', profileRule(st)))
        ? { ...next, ...normalizeRepRange(next.reps, next.repsMin, isPerSide(next) ? 2 : 1) }
        : next
    })
  // Back in the profile's unit, a number shown and left alone kept exactly as it was stored.
  const saveAs = (out: SlotCfg) => onSave(storedTarget(useStore.getState().S, ex.id, out, seedStored))
  const save = () => {
    if (progressionStepInvalid) return
    close()
    const sets = Math.min(PLAN_MAX_SETS, Math.max(1, Math.round(Number(c.sets)) || (cardio ? 1 : 3)))
    // Only carry progression settings that differ from the inherited default, so a plan file
    // stays readable and "follow the routine" keeps meaning exactly that.
    const prog: SlotCfg = {}
    if (c.prog) prog.prog = c.prog
    if (c.inc != null && c.inc > 0) prog.inc = c.inc
    // Epley deloading is configurable per occurrence, but the default stays omitted so older
    // plans retain their compact shape and keep the existing 90% behaviour.
    if (mode === 'reps' && !bw && (activePolicy === 'linear' || climbsRange(activePolicy))) {
      const deloadFactor = Math.max(0.5, Math.min(0.95, Number(c.deloadFactor) || 0.9))
      if (deloadFactor !== 0.9) prog.deloadFactor = deloadFactor
    }
    // Shorter rests: the floor, only when it is not the default.
    if (mode === 'reps' && activePolicy === 'density') {
      const restMin = Math.max(15, Math.min(600, Math.round(Number(c.restMin)) || DENSITY_FLOOR))
      if (restMin !== DENSITY_FLOOR) prog.restMin = restMin
    }
    // Written only when it differs from what the dataset already says, so a barbell config
    // stays exactly the shape it was before these flags existed.
    // `bodyweight` is true of a hold as much as of a set of reps. `side` used to be dropped on
    // switching to Time too — a timed hold has no rep count to split — but "per side" does not
    // have to mean splitting: for a hold it means doing the whole thing once per side, so the
    // flag now survives the switch and buildWorkSets doubles the planned sets instead.
    const flags: SlotCfg = {}
    if (bw !== isBodyweightEq(ex.id)) flags.bodyweight = bw
    // Free text, e.g. a pyramid's per-set loading ("bar only, +1 plate/side each set") — the
    // sets/reps/weight fields are one flat target and have no room for that on their own.
    // Mode-independent, so it is spread in below rather than folded into `flags`.
    const note = (c.note || '').trim().slice(0, 500)
    const withNote = note ? { note } : {}
    // Only written when there are any, so a plan that never asked for warm-ups keeps the exact
    // shape it had — and reads back as 0 either way (buildSets).
    // The slot's own warm-up choice (lib/warmup-ramp.ts): Auto, a block of its own or none, written
    // only when picked; otherwise the older count, or nothing and the slot follows Settings.
    const warmChoice = warmupModeOf(c)
    const ownRows = warmChoice === 'own' ? ownRowsOf(c) : []
    const warmupSets = warmChoice
      ? 0
      : Math.max(0, Math.min(MAX_PLANNED_WARMUPS, Math.round(Number(c.warmupSets)) || 0))
    const withWarmups = warmChoice
      ? { warmup: warmChoice, ...(ownRows.length ? { warmupRows: ownRows } : {}) }
      : warmupSets
        ? { warmupSets }
        : {}
    // Per-exercise rest (issue #10): written only when a positive value was set, so 0 keeps
    // inheriting the global rest timer and a config that never touched it stays the shape it
    // was. Mode-independent — a heavy triple, a plank and a cardio interval all rest.
    // "No timer" is its own `restOff` rather than a 0, which has always meant the default.
    const restSec = Math.max(0, Math.round(Number(c.restSec)) || 0)
    const withRest = restSec ? { restSec } : c.restOff === true ? { restOff: true } : {}
    // What a dumbbell weight means in this slot (lib/dumbbells.ts): written only when the slot
    // picked its own, so every other config stays the shape it was.
    const dbLoad = isBellEx(ex) && !bw ? dbLoadOf(c.dbLoad) : null
    const withMeant = dbLoad ? { dbLoad } : {}
    // "Last set to failure": written only when on, so a plan that never asked keeps its shape.
    const withFailure = c.lastToFailure === true ? { lastToFailure: true } : {}
    // The warm-ups' own rest and the break between sides (Discord "set-specific rest timers"):
    // optional fields, written only when chosen, so a config that never touched them keeps its
    // exact shape and rests as it always did (lib/supersetFlow.ts warmupRestSecFor, sideRestFor).
    // Planned substitutes (lib/routine-backups.ts): kept whenever the slot has them, whichever
    // sheet saves it, so an edit here never drops them; only real exercises, never itself.
    const withSubs = withBackups(c.subs, ex.id, (id) => !!EXIDX[id], c.subCfg)
    // The rest into the next exercise (D#487), only when picked: else the profile's or the work rest.
    const withNext =
      c.nextRestOff === true
        ? { nextRestOff: true }
        : c.nextRestSec != null && c.nextRestSec > 0
          ? { nextRestSec: Math.round(Number(c.nextRestSec)) }
          : {}
    const withSetRests = {
      ...(c.warmupRestOff === true
        ? { warmupRestOff: true }
        : c.warmupRestSec != null && c.warmupRestSec > 0
          ? { warmupRestSec: Math.round(Number(c.warmupRestSec)) }
          : {}),
      ...withNext,
      ...(perSide && mode === 'time' && c.sideRestOff === true
        ? { sideRestOff: true }
        : perSide && c.sideRestSec != null && c.sideRestSec > 0
          ? { sideRestSec: Math.round(Number(c.sideRestSec)) }
          : {}),
      // Holds that start by themselves, this exercise's own say (lib/auto-holds.ts autoHoldsFor):
      // written only when picked, so every other hold follows Settings.
      ...(mode === 'time' && typeof c.autoHold === 'boolean' ? { autoHold: c.autoHold } : {}),
    }
    // The treadmill's grade, only when it has one, so a flat slot keeps the shape it had.
    const incline = clampIncline(c.incline)
    const level = clampLevel(c.level)
    if (cardio)
      saveAs({
        sets,
        min: Math.max(1, Math.round(Number(c.min)) || 20),
        speed: Math.max(0, c.speed || 8),
        ...(incline != null && incline > 0 ? { incline } : {}),
        ...(level != null && level > 0 ? { level } : {}),
        ...withNote,
        ...withRest,
        ...withNext,
        ...withSubs,
      })
    else if (mode === 'distance')
      saveAs({
        sets,
        mode: 'distance',
        m: Math.max(1, Math.round(Number(c.m)) || 20),
        weight: Math.max(0, c.weight || 0),
        ...flags,
        ...withNote,
        ...withWarmups,
        ...withRest,
        ...withSetRests,
        ...withMeant,
        ...withFailure,
        ...withSubs,
      })
    else if (mode === 'time')
      saveAs({
        sets,
        mode: 'time',
        sec: Math.max(1, Math.round(Number(c.sec)) || 45),
        weight: Math.max(0, c.weight || 0),
        ...flags,
        ...(perSide ? { side: true } : {}),
        ...prog,
        ...withNote,
        ...withWarmups,
        ...withRest,
        ...withSetRests,
        ...withMeant,
        ...withFailure,
        ...withSubs,
      })
    else {
      // A unilateral target is stored even: the split has to divide, and a typed 15 would
      // otherwise plan seven reps on one side and eight on the other, every session.
      const typed = Math.max(1, Math.round(Number(c.reps)) || 10)
      const stride = perSide ? 2 : 1
      let reps = perSide ? Math.ceil(typed / stride) * stride : typed
      let range = null
      if (ranged) {
        range = normalizeRepRange(reps, c.repsMin, stride)
        reps = range.reps
      }
      // The bands each set starts with (lib/bands.ts), only on a band exercise and only when picked.
      const planBands = bandsOn && !perSide ? setBandsOf({ bands: c.bands }) : []
      const out: SlotCfg = {
        sets,
        mode: 'reps',
        reps,
        weight: Math.max(0, c.weight || 0),
        ...flags,
        ...(perSide ? { side: true } : {}),
        ...prog,
        ...withNote,
        ...withWarmups,
        ...withRest,
        ...withSetRests,
        ...withMeant,
        ...withSubs,
        ...(planBands.length ? { bands: planBands } : {}),
      }
      const tempo = normalizeTempo(c.tempo)
      if (tempo) out.tempo = tempo
      // The list is the prescription; sets and reps follow it, so everything that reads the
      // flat target (a config sheet reopened with the toggle off, older builds) still makes sense.
      const list = pyramid ? normalizePyramid(c.pyramid, stride) : []
      if (list.length) Object.assign(out, flatFromPyramid(list), { pyramid: list })
      const pyramidRest = list.length ? normalizePyramidRest(c.pyramidRest, list.length) : []
      if (pyramidRest.length) out.pyramidRest = pyramidRest
      const pyramidWeight = list.length && !bw ? normalizePyramidWeight(c.pyramidWeight, list.length) : []
      if (pyramidWeight.length) out.pyramidWeight = pyramidWeight
      if (ranged && range) out.repsMin = range.repsMin
      // Triple progression's set ceiling, written only when it is above the starting sets: at the
      // same number it would add nothing, and the plan keeps the shape it had.
      if (triple && !list.length && setsMaxOf(c) > sets) out.setsMax = setsMaxOf(c)
      // A ceiling below the working reps would tell you to add a set on day one.
      if (bw && !((out.weight ?? 0) > 0) && c.repsMax != null && c.repsMax > 0)
        out.repsMax = Math.max(reps, Math.round(Number(c.repsMax)))
      // Every set in this exercise becomes a drop-set/rest-pause (buildSets stamps the rows) —
      // decided here, in the plan, not re-decided live each time you train it.
      if (!list.length && c.intensifier && c.intensifier.type) out.intensifier = intensifierToSave(c.intensifier)
      // Back-off sets: written only when on, and only where the sheet offered them.
      if (c.backoff === true && backoffOffered(out, 'reps', ex, bw) && isBackoff({ ...out, backoff: true }))
        out.backoff = true
      // A pyramid has its own Max set for this, so the flag is not offered (or kept) there.
      if (!list.length) Object.assign(out, withFailure)
      saveAs(out)
    }
  }
  return (
    <>
      {isMissing(ex) ? (
        <h3 className={exerciseNameClass(ex)}>{exerciseNameFor(ex)}</h3>
      ) : (
        <div className="row between" style={{ gap: 8, alignItems: 'flex-start' }}>
          <h3 className={exerciseNameClass(ex)}>{exerciseNameFor(ex)}</h3>
          <FavButton id={ex.id} />
        </div>
      )}
      <Media ex={ex} notes={c.note} />
      {/* The same tags the exercise detail sheet shows, secondaries included: choosing what goes
        into a plan is exactly when "what else does this hit" matters, and until now that was
        only visible from the Exercises tab, after the fact. Custom exercises and the newer
        metadata name muscles by the map's ids ("forearm", "gluteal"), which only MUSCLE_NAME
        turns into a translatable label. */}
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', margin: '10px 0 14px' }}>
        {detailTags(ex).map((tg) => {
          if (tg.other) {
            if (!showOther)
              return (
                <button key={tg.key} type="button" className="tag" onClick={() => setShowOther(true)}>
                  {tg.label}
                </button>
              )
            return [
              ...tg.other.map((m, i) => (
                <span key={tg.key + '-o-' + i} className="tag dim">
                  {m.label} {m.pct}
                </span>
              )),
              <button
                key={tg.key + '-close'}
                type="button"
                className="tag"
                onClick={() => setShowOther(false)}
                aria-label="Close"
              >
                ×
              </button>,
            ]
          }
          return (
            <span key={tg.key} className={'tag' + (tg.acc ? ' acc' : '')}>
              {tg.icon && <Icon name={tg.icon} />}
              {tg.label}
            </span>
          )
        })}
      </div>
      {descFor(ex) && <div className="exnote">{descFor(ex)}</div>}
      <div style={{ marginBottom: 14 }}>
        <Segmented
          className="seg-range"
          value={mode}
          onChange={setMode}
          options={[
            ...(cardioEx ? [{ value: 'cardio' as const, label: 'Cardio' }] : []),
            { value: 'reps' as const, label: 'Reps' },
            { value: 'time' as const, label: 'Time' },
            { value: 'distance' as const, label: 'Distance' },
          ]}
        />
      </div>
      <div className="row cfgrow" style={{ marginBottom: mode === 'time' ? 8 : 18 }}>
        {cardio ? (
          <>
            <Stepper
              label="Intervals"
              value={c.sets ?? null}
              step={1}
              decimal={false}
              onChange={(v) => setC((x) => ({ ...x, sets: v }))}
            />
            <Stepper
              label="Minutes"
              value={c.min ?? null}
              step={1}
              decimal={false}
              onChange={(v) => setC((x) => ({ ...x, min: v }))}
            />
            {/* Typed and stepped in the profile's unit, kept in km/h (lib/speed.ts). */}
            <Stepper
              label={speedUnit === 'mph' ? 'Speed (mph)' : 'Speed (km/h)'}
              value={toSpeed(c.speed, speedUnit) ?? null}
              step={0.5}
              onChange={(v) => setC((x) => ({ ...x, speed: fromSpeed(v, speedUnit) }))}
            />
            {/* The grade it starts at, where the exercise has one (lib/incline.ts); the workout rows
            take it from here when last time had none. */}
            {(inclineFits(ex) || (c.incline != null && c.incline > 0)) && (
              <Stepper
                label="Incline (%)"
                value={c.incline || 0}
                step={INCLINE_STEP}
                max={INCLINE_MAX}
                onChange={(v) => setC((x) => ({ ...x, incline: clampIncline(v) ?? undefined }))}
              />
            )}
            {/* The resistance level it starts at on a bike, a rower or a cross trainer. */}
            {(levelFits(ex) || (c.level != null && c.level > 0)) && (
              <Stepper
                label="Level"
                value={c.level || 0}
                step={1}
                decimal={false}
                max={LEVEL_MAX}
                onChange={(v) => setC((x) => ({ ...x, level: clampLevel(v) ?? undefined }))}
              />
            )}
          </>
        ) : mode === 'distance' ? (
          <>
            {/* A carry or a sled (Reddit, #1011): metres per set, and the load. */}
            <Stepper
              label="Sets"
              value={c.sets ?? null}
              step={1}
              min={1}
              max={PLAN_MAX_SETS}
              decimal={false}
              onChange={(v) => setC((x) => ({ ...x, sets: v }))}
            />
            <Stepper
              label="Metres"
              value={c.m ?? null}
              step={5}
              decimal={false}
              onChange={(v) => setC((x) => ({ ...x, m: v }))}
            />
            {!bw && (
              <Stepper
                label={`Weight (${st.unit})`}
                value={c.weight ?? null}
                step={2.5}
                onChange={(v) => setC((x) => ({ ...x, weight: v }))}
              />
            )}
          </>
        ) : mode === 'time' ? (
          <>
            <Stepper
              label="Sets"
              value={c.sets ?? null}
              step={1}
              min={1}
              max={PLAN_MAX_SETS}
              decimal={false}
              onChange={(v) => setC((x) => ({ ...x, sets: v }))}
            />
            <Stepper
              label="Seconds"
              value={c.sec ?? null}
              step={5}
              decimal={false}
              onChange={(v) => setC((x) => ({ ...x, sec: v }))}
            />
            {/* A bodyweight hold's load is the "Added" row below — showing both put two fields on
            one value. */}
            {!bw && (
              <Stepper
                label={`Weight (${st.unit})`}
                value={c.weight ?? null}
                step={2.5}
                onChange={(v) => setC((x) => ({ ...x, weight: v }))}
              />
            )}
          </>
        ) : (
          <>
            {/* Rest-pause always trains as exactly two rows — a warm-up at this rep count, then one
            rest-pause work set — so "Sets" has nothing left to mean and only invites a mismatch. */}
            {c.intensifier?.type !== 'restpause' && !pyramid && (
              <Stepper
                label={triple ? 'Sets from' : 'Sets'}
                value={c.sets ?? null}
                step={1}
                min={1}
                max={PLAN_MAX_SETS}
                decimal={false}
                onChange={(v) => setC((x) => ({ ...x, sets: v }))}
              />
            )}
            {!ranged && !pyramid && (
              <Stepper
                label="Reps"
                value={c.reps ?? null}
                step={perSide ? 2 : 1}
                max={PLAN_MAX_REPS}
                decimal={false}
                onChange={(v) => setC((x) => ({ ...x, reps: v }))}
              />
            )}
            {/* On bodyweight work the weight stepper is the click #32 is about, so it is not here
            until there is a belt to describe — see the added-weight row below. */}
            {!bw && !pyramid && (
              <Stepper
                label={`Weight (${st.unit})`}
                value={c.weight ?? null}
                step={2.5}
                onChange={(v) => setC((x) => ({ ...x, weight: v }))}
              />
            )}
          </>
        )}
      </div>
      {/* Pyramid sets: a row per set, each with its own reps or Max, rest and weight. A set left
        at 0 weight starts from that same set last time (buildSets). */}
      {pyramid && (
        <div style={{ marginTop: -10, marginBottom: 18 }}>
          {/* Presets replace the list (and its rests and weights) in one tap; the sheet is not saved
          until Save. */}
          <div className="chips" style={{ marginBottom: 10 }}>
            {PYRAMID_PRESETS.map((preset, k) => (
              <button
                key={k}
                type="button"
                className="chip"
                onClick={() =>
                  setC((x) => ({ ...x, pyramid: [...preset], pyramidRest: undefined, pyramidWeight: undefined }))
                }
              >
                {pyramidLabel(preset)}
              </button>
            ))}
          </div>
          {(c.pyramid || []).map((p, i) => (
            <div key={i} style={{ marginBottom: 10 }}>
              <div className="row cfgrow" style={{ marginBottom: 4 }}>
                {p === PYRAMID_MAX ? (
                  <div className="small">
                    <strong>{`Set ${i + 1}`}</strong> · Max: as many reps as you can
                  </div>
                ) : (
                  <Stepper
                    label={`Set ${i + 1}`}
                    value={p}
                    step={perSide ? 2 : 1}
                    min={1}
                    decimal={false}
                    onChange={(v) => setPyramidAt(i, v)}
                  />
                )}
                <Stepper
                  label="Rest (s)"
                  of={`Set ${i + 1}`}
                  value={(c.pyramidRest || [])[i] || 0}
                  step={15}
                  decimal={false}
                  onChange={(v) =>
                    setC((x) => {
                      const rest = Array.from(
                        { length: (x.pyramid || []).length },
                        (_, j) => (x.pyramidRest || [])[j] || 0,
                      )
                      rest[i] = v
                      return { ...x, pyramidRest: rest }
                    })
                  }
                />
              </div>
              {/* Bodyweight work has its one "Added" load below instead. */}
              {!bw && (
                <div className="row cfgrow" style={{ marginBottom: 4 }}>
                  <Stepper
                    label={`Weight (${st.unit})`}
                    of={`Set ${i + 1}`}
                    value={(c.pyramidWeight || [])[i] || 0}
                    step={2.5}
                    onChange={(v) =>
                      setC((x) => {
                        const weight = Array.from(
                          { length: (x.pyramid || []).length },
                          (_, j) => (x.pyramidWeight || [])[j] || 0,
                        )
                        weight[i] = v
                        return { ...x, pyramidWeight: weight }
                      })
                    }
                  />
                </div>
              )}
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                <Button
                  size="sm"
                  variant={p === PYRAMID_MAX ? 'primary' : 'plain'}
                  aria-pressed={p === PYRAMID_MAX}
                  aria-label={nameIn(`Set ${i + 1}`, 'Max')}
                  onClick={() => setPyramidAt(i, p === PYRAMID_MAX ? c.reps || 10 : PYRAMID_MAX)}
                >
                  Max
                </Button>
                {(c.pyramid || []).length > 1 && (
                  <Button
                    size="sm"
                    icon="trash"
                    aria-label={nameIn(`Set ${i + 1}`, 'Remove set')}
                    title="Remove set"
                    onClick={() =>
                      setC((x) => ({
                        ...x,
                        pyramid: (x.pyramid || []).filter((_, j) => j !== i),
                        pyramidRest: x.pyramidRest?.filter((_, j) => j !== i),
                        pyramidWeight: x.pyramidWeight?.filter((_, j) => j !== i),
                      }))
                    }
                  />
                )}
              </div>
            </div>
          ))}
          <Button
            size="sm"
            icon="plus"
            disabled={(c.pyramid || []).length >= MAX_PYRAMID_SETS}
            onClick={() =>
              setC((x) => {
                const py = x.pyramid || []
                const last = py[py.length - 1]
                return {
                  ...x,
                  pyramid: last === undefined ? py : [...py, last],
                  // The new set copies the last one's rest too, like its target.
                  pyramidRest: x.pyramidRest?.length
                    ? [...py.map((_, j) => x.pyramidRest?.[j] || 0), x.pyramidRest[py.length - 1] || 0]
                    : x.pyramidRest,
                  pyramidWeight: x.pyramidWeight?.length
                    ? [...py.map((_, j) => x.pyramidWeight?.[j] || 0), x.pyramidWeight[py.length - 1] || 0]
                    : x.pyramidWeight,
                }
              })
            }
          >
            Add set
          </Button>
          <div className="small dim" style={{ marginTop: 8 }}>
            A set left at 0 rest uses the exercise’s rest.
          </div>
          {!bw && (
            <div className="small dim" style={{ marginTop: 4 }}>
              A set left at 0 weight starts from that set’s weight last time.
            </div>
          )}
        </div>
      )}
      {c.intensifier?.type === 'restpause' && (
        <div className="small dim" style={{ marginTop: -10, marginBottom: 18 }}>
          Rest-pause always trains as one warm-up set at this rep count, then one rest-pause work set. "Sets" isn’t used
          here.
        </div>
      )}
      {/* Planned warm-ups: the session used to start at the work weight and you added every
        warm-up by hand, every time. Rest-pause is excluded because it builds its own warm-up
        row, and cardio because an interval plan has no load to ramp. */}
      {!cardio && c.intensifier?.type !== 'restpause' && <WarmupConfig st={st} ex={ex} c={c} setC={setC} />}
      {mode === 'time' && !bw && (
        <div className="small dim" style={{ marginBottom: 18 }}>
          A timer runs while you hold the set. Leave the weight at 0 for bodyweight holds.
        </div>
      )}
      {/* Per-exercise rest (issue #10). Its own full-width row, like the other steppers with an
        explanation under them, and outside every mode branch because a heavy triple, a plank
        and a cardio interval all rest — they just do not all want the same break. */}
      {/* The default rest, no timer, or a time of its own: the warm-ups' three choices. The wheel
        opens on the rest that applies now (#735), and 0:00 on it is no timer. */}
      <div className="sect-b cfg-rest" style={{ marginBottom: 6 }}>
        <Row
          icon="timer"
          iconTint="var(--orange)"
          title="Rest for this exercise"
          accessory="chevron"
          value={
            c.restSec != null && c.restSec > 0 ? fmtRest(c.restSec) : c.restOff === true ? 'No timer' : restLikeAll
          }
          onClick={() =>
            menuSheet({
              title: 'Rest for this exercise',
              items: [
                {
                  icon: 'timer',
                  label: restLikeAll,
                  on: !(c.restSec != null && c.restSec > 0) && c.restOff !== true,
                  onClick: () =>
                    setC((x) => {
                      const { restSec, restOff, ...rest } = x
                      return rest
                    }),
                },
                {
                  icon: 'pause',
                  label: 'No timer',
                  on: !(c.restSec != null && c.restSec > 0) && c.restOff === true,
                  onClick: () =>
                    setC((x) => {
                      const { restSec, restOff, ...rest } = x
                      return { ...rest, restOff: true }
                    }),
                },
                {
                  icon: 'clock',
                  label: 'Pick a time',
                  on: c.restSec != null && c.restSec > 0,
                  onClick: () =>
                    durationSheet({
                      title: 'Rest for this exercise',
                      value: restWheelValue(c.restSec, c.restOff === true ? 0 : st.restSec),
                      max: REST_MAX,
                      off: 'No timer',
                      onDone: (v) =>
                        setC((x) => {
                          const { restSec, restOff, ...rest } = x
                          return v > 0 ? { ...rest, restSec: v } : { ...rest, restOff: true }
                        }),
                    }),
                },
              ],
            })
          }
        />
      </div>
      <div className="small dim" style={{ marginBottom: 18 }}>
        Rest after each set of this exercise. No timer means no countdown, you go when you’re ready.
      </div>
      {/* The rest after this exercise's last set, into the next one (D#487). */}
      <>
        <div className="sect-b cfg-rest" style={{ marginBottom: 6 }}>
          <Row
            icon="timer"
            iconTint="var(--teal)"
            title="Rest before the next exercise"
            accessory="chevron"
            value={
              c.nextRestOff === true
                ? 'No timer'
                : c.nextRestSec != null && c.nextRestSec > 0
                  ? fmtRest(c.nextRestSec)
                  : nextLikeAll
            }
            onClick={() =>
              menuSheet({
                title: 'Rest before the next exercise',
                items: [
                  {
                    icon: 'timer',
                    label: nextLikeAll,
                    on: !(c.nextRestOff === true) && !(c.nextRestSec != null && c.nextRestSec > 0),
                    onClick: () =>
                      setC((x) => {
                        const { nextRestSec, nextRestOff, ...rest } = x
                        return rest
                      }),
                  },
                  {
                    icon: 'pause',
                    label: 'No timer',
                    on: c.nextRestOff === true,
                    onClick: () =>
                      setC((x) => {
                        const { nextRestSec, nextRestOff, ...rest } = x
                        return { ...rest, nextRestOff: true }
                      }),
                  },
                  {
                    icon: 'clock',
                    label: 'Pick a time',
                    on: c.nextRestOff !== true && c.nextRestSec != null && c.nextRestSec > 0,
                    onClick: () =>
                      durationSheet({
                        title: 'Rest before the next exercise',
                        value:
                          c.nextRestSec != null && c.nextRestSec > 0
                            ? c.nextRestSec
                            : nextAll != null && nextAll > 0
                              ? nextAll
                              : 120,
                        max: REST_MAX,
                        off: 'No timer',
                        onDone: (v) =>
                          setC((x) => {
                            const { nextRestSec, nextRestOff, ...rest } = x
                            return v > 0 ? { ...rest, nextRestSec: v } : { ...rest, nextRestOff: true }
                          }),
                      }),
                  },
                ],
              })
            }
          />
        </div>
        <div className="small dim" style={{ marginBottom: 18 }}>
          The break after this exercise’s last set, to change machines before the next one.
        </div>
      </>
      {/* The warm-ups' own rest: the profile's or like the work sets (no field, as always), no timer,
        or a time of their own. The last warm-up still rests the full work rest before the first work set. */}
      {!cardio && (
        <>
          <div className="sect-b cfg-rest" style={{ marginBottom: 6 }}>
            <Row
              icon="timer"
              iconTint="var(--yellow)"
              title="Rest between warm-ups"
              accessory="chevron"
              value={
                c.warmupRestOff === true
                  ? 'No timer'
                  : c.warmupRestSec != null && c.warmupRestSec > 0
                    ? fmtRest(c.warmupRestSec)
                    : warmLikeAll
              }
              onClick={() =>
                menuSheet({
                  title: 'Rest between warm-ups',
                  items: [
                    {
                      icon: 'timer',
                      label: warmLikeAll,
                      on: !(c.warmupRestOff === true) && !(c.warmupRestSec != null && c.warmupRestSec > 0),
                      onClick: () =>
                        setC((x) => {
                          const { warmupRestSec, warmupRestOff, ...rest } = x
                          return rest
                        }),
                    },
                    {
                      icon: 'pause',
                      label: 'No timer',
                      on: c.warmupRestOff === true,
                      onClick: () =>
                        setC((x) => {
                          const { warmupRestSec, warmupRestOff, ...rest } = x
                          return { ...rest, warmupRestOff: true }
                        }),
                    },
                    {
                      icon: 'clock',
                      label: 'Pick a time',
                      on: c.warmupRestOff !== true && c.warmupRestSec != null && c.warmupRestSec > 0,
                      onClick: () =>
                        durationSheet({
                          title: 'Rest between warm-ups',
                          value: restWheelValue(c.warmupRestSec, warmApplies),
                          max: REST_MAX,
                          off: 'No timer',
                          onDone: (v) =>
                            setC((x) => {
                              const { warmupRestSec, warmupRestOff, ...rest } = x
                              return v > 0 ? { ...rest, warmupRestSec: v } : { ...rest, warmupRestOff: true }
                            }),
                        }),
                    },
                  ],
                })
              }
            />
          </div>
          <div className="small dim" style={{ marginBottom: 18 }}>
            Warm-ups are light, so they can rest less, or not at all. The last one still gets the full rest before your
            first work set.
          </div>
        </>
      )}
      {/* The break between the two sides of a per-side set. Without one: none for reps, the short
        switch pause for a hold, as before. */}
      {!cardio && perSide && (
        <>
          <div className="sect-b cfg-rest" style={{ marginBottom: 6 }}>
            {/* A reps set has no break by default, so 0:00 on the wheel is its "no timer". A hold's
            default is the 10 s switch, so it gets the warm-ups' three choices to turn it off (#636). */}
            <Row
              icon="sides"
              iconTint="var(--blue)"
              title="Rest between sides"
              accessory="chevron"
              value={
                mode === 'time' && c.sideRestOff === true
                  ? 'No timer'
                  : c.sideRestSec != null && c.sideRestSec > 0
                    ? fmtRest(c.sideRestSec)
                    : mode === 'time'
                      ? sideDefault
                      : 'No timer'
              }
              onClick={() =>
                mode === 'time'
                  ? menuSheet({
                      title: 'Rest between sides',
                      items: [
                        {
                          icon: 'timer',
                          label: sideDefault,
                          on: c.sideRestOff !== true && !(c.sideRestSec != null && c.sideRestSec > 0),
                          onClick: () =>
                            setC((x) => {
                              const { sideRestSec, sideRestOff, ...rest } = x
                              return rest
                            }),
                        },
                        {
                          icon: 'pause',
                          label: 'No timer',
                          on: c.sideRestOff === true,
                          onClick: () =>
                            setC((x) => {
                              const { sideRestSec, sideRestOff, ...rest } = x
                              return { ...rest, sideRestOff: true }
                            }),
                        },
                        {
                          icon: 'clock',
                          label: 'Pick a time',
                          on: c.sideRestOff !== true && c.sideRestSec != null && c.sideRestSec > 0,
                          onClick: () =>
                            durationSheet({
                              title: 'Rest between sides',
                              value: c.sideRestSec != null && c.sideRestSec > 0 ? c.sideRestSec : 10,
                              max: REST_MAX,
                              off: 'No timer',
                              onDone: (v) =>
                                setC((x) => {
                                  const { sideRestSec, sideRestOff, ...rest } = x
                                  return v > 0 ? { ...rest, sideRestSec: v } : { ...rest, sideRestOff: true }
                                }),
                            }),
                        },
                      ],
                    })
                  : durationSheet({
                      title: 'Rest between sides',
                      value: c.sideRestSec != null && c.sideRestSec > 0 ? c.sideRestSec : 0,
                      max: REST_MAX,
                      off: 'No timer',
                      onDone: (v) =>
                        setC((x) => {
                          const { sideRestSec, sideRestOff, ...rest } = x
                          return v > 0 ? { ...rest, sideRestSec: v } : rest
                        }),
                    })
              }
            />
          </div>
          <div className="small dim" style={{ marginBottom: 18 }}>
            A breather after one side, before the other. The full rest comes once both sides are done.
          </div>
        </>
      )}
      {/* Holds that start by themselves (Settings → Workout): as Settings says, or always on or off
        for this exercise (a plank yes, a dead hang you want to chalk up for, no). */}
      {!cardio && mode === 'time' && (
        <div className="sect-b" style={{ marginBottom: 18 }}>
          <SelectRow
            icon="stopwatch"
            iconTint="var(--orange)"
            title="Holds start by themselves"
            sheetTitle="Holds start by themselves"
            value={c.autoHold === true ? 'on' : c.autoHold === false ? 'off' : 'default'}
            onChange={(v) =>
              setC((x) => {
                const { autoHold, ...rest } = x
                return v === 'on' ? { ...rest, autoHold: true } : v === 'off' ? { ...rest, autoHold: false } : rest
              })
            }
            options={[
              { value: 'default', label: 'As in Settings' },
              { value: 'on', label: 'On' },
              { value: 'off', label: 'Off' },
            ]}
          />
        </div>
      )}
      {/* Planned substitutes for this slot, in the routine editor: what the swap sheet offers first
        when the machine is taken. */}
      {backupsEditable && (
        <>
          <div className="sect-b" style={{ marginBottom: 6 }}>
            <Row
              icon="swap"
              iconTint="var(--teal)"
              title="Backups"
              accessory="chevron"
              value={(c.subs || []).length ? String((c.subs || []).filter((id) => EXIDX[id]).length) : 'None'}
              subtitle={
                (c.subs || [])
                  .map((id) => EXIDX[id])
                  .filter(Boolean)
                  .map(exerciseNameFor)
                  .join(', ') || undefined
              }
              onClick={() =>
                ui().openSheet((done) => (
                  <BackupsSheet
                    ex={ex}
                    slot={c}
                    routine={routine}
                    subs={c.subs || []}
                    configs={c.subCfg}
                    onChange={(subs, subCfg) => setC((x) => ({ ...x, subs, subCfg }))}
                    close={done}
                  />
                ))
              }
            />
          </div>
          <div className="small dim" style={{ marginBottom: 18 }}>
            Machine taken? Pick what you’d do instead, and a swap mid-workout offers these first.
          </div>
        </>
      )}
      {/* ---------- bodyweight + per side (issues #31/#32/#33) ---------- */}
      {!cardio && (
        <div className="sect-b" style={{ marginBottom: 8 }}>
          <Row
            icon="figureStrength"
            iconTint="var(--acc)"
            title="Bodyweight"
            subtitle={
              bw
                ? mode === 'time'
                  ? 'No weight to enter. Just time the hold.'
                  : 'No weight to enter. Just log the reps.'
                : 'Ask for a weight on every set.'
            }
          >
            <Switch checked={bw} onChange={(v) => setC((x) => ({ ...x, bodyweight: v, weight: v ? 0 : x.weight }))} />
          </Row>
          {mode !== 'cardio' && mode !== 'distance' && (
            <Row
              icon="sides"
              iconTint="var(--blue)"
              title="Per side"
              subtitle={
                mode === 'time'
                  ? perSide
                    ? (c.sets || 0) === 1
                      ? `${c.sets || 0} set becomes ${(c.sets || 0) * 2}: one on each side, ${c.sec || 0}s held every time.`
                      : `${c.sets || 0} sets become ${(c.sets || 0) * 2}: one on each side, ${c.sec || 0}s held every time.`
                    : 'For side planks, single-arm holds and the like. Trains each side on its own.'
                  : perSide
                    ? `You still log the total: ${c.reps || 0} is ${fmtNum(sideReps(c.reps))} per side.`
                    : 'For lunges, single-arm rows and the like.'
              }
            >
              {/* Reps: turning it on rounds the target up to an even number, since half of an odd total
            is a rep one side does not get. Time: nothing to round — a hold's whole duration
            happens twice, so only the flag changes (buildWorkSets doubles the planned sets). */}
              <Switch
                checked={perSide}
                onChange={(v) =>
                  setC((x) => {
                    if (mode === 'time') return { ...x, side: v || undefined }
                    const next = { ...x, side: v || undefined, reps: v ? Math.ceil((x.reps || 0) / 2) * 2 : x.reps }
                    return climbsRange(policyFor({ ...next, id: ex.id }, routine, 'reps', profileRule(st)))
                      ? { ...next, ...normalizeRepRange(next.reps, next.repsMin, v ? 2 : 1) }
                      : next
                  })
                }
              />
            </Row>
          )}
          {/* Resistance bands (Reddit): chips under every set, and the bands each set starts with. */}
          {mode === 'reps' && (
            <Row
              icon="kettlebell"
              iconTint="var(--pink)"
              title="Log with bands"
              subtitle={
                bandsOn
                  ? 'Each set gets band chips. Pick the ones it starts with below.'
                  : 'Pick the band colour per set, "15 × Red".'
              }
            >
              <Switch checked={bandsOn} onChange={setBandsOn} />
            </Row>
          )}
          {bandsOn && !perSide && (
            <div style={{ padding: '4px 12px 10px' }}>
              <BandChips
                className="plan"
                label="Bands every set starts with"
                value={setBandsOf({ bands: c.bands })}
                onToggle={(id) => setC((x) => ({ ...x, bands: toggleSetBand({ bands: x.bands }, id)?.bands }))}
              />
            </div>
          )}
          {/* Off keeps the list as `pyramidDraft`, so a stray tap does not lose it before Save
          (save writes neither field unless the toggle is on). */}
          {/* The last work set of every session is marked as taken to failure, like Greyskull's
          final AMRAP set (workout-model isFailureSet, history.ts applyFailurePlan). A pyramid
          already has its Max set for that. */}
          {!pyramid && (
            <Row
              icon="gauge"
              iconTint="var(--purple)"
              title="Last set to failure"
              subtitle={
                c.lastToFailure
                  ? 'The last set goes until nothing is left, and counts as all-out effort unless you rate it.'
                  : 'Plan the final set as an all-out one.'
              }
            >
              <Switch
                checked={c.lastToFailure === true}
                onChange={(v) => setC((x) => ({ ...x, lastToFailure: v || undefined }))}
              />
            </Row>
          )}
          {mode === 'reps' && (
            <Row
              icon="steps"
              iconTint="var(--acc)"
              title="Pyramid sets"
              subtitle="A different rep target for each set, e.g. 12 · 8 · 6 · Max · 12."
            >
              <Switch
                checked={pyramid}
                onChange={(v) =>
                  setC((x) =>
                    v
                      ? { ...x, pyramid: x.pyramidDraft || pyramidFromFlat(x), intensifier: undefined }
                      : { ...x, ...flatFromPyramid(x.pyramid || []), pyramidDraft: x.pyramid, pyramid: undefined },
                  )
                }
              />
            </Row>
          )}
          {/* Tempo (#572): seconds down, pause, up, squeeze, shown on the exercise in every workout
          with a guide that counts it. Written only when set, so a slot without keeps its shape. */}
          {mode === 'reps' && (
            <Row
              icon="stopwatch"
              iconTint="var(--teal)"
              title="Tempo"
              subtitle={
                normalizeTempo(c.tempo)
                  ? `${repSec(c.tempo)} s per rep, a guide in the workout counts it for you.`
                  : 'Like 3-1-1-0: three seconds down, one at the bottom, one up.'
              }
              value={normalizeTempo(c.tempo) || 'None'}
              accessory="chevron"
              onClick={() =>
                tempoSheet({
                  value: normalizeTempo(c.tempo),
                  onDone: (v) => setC((x) => ({ ...x, tempo: v || undefined })),
                })
              }
            />
          )}
        </div>
      )}
      {/* A stepper is too wide to sit in a list row next to a label — it squeezes the text to
        one word per line — so added weight gets the same full-width treatment as sets and
        reps, with its explanation underneath. */}
      {bw && (
        <>
          <div className="row cfgrow" style={{ marginBottom: 8 }}>
            <Stepper
              label={`Added (${st.unit})`}
              value={c.weight || 0}
              step={2.5}
              onChange={(v) => setC((x) => ({ ...x, weight: v }))}
            />
          </div>
          <div className="small dim" style={{ marginBottom: 18 }}>
            For dips or pull-ups with a belt. Progression then follows the weight.
          </div>
        </>
      )}
      {/* The rep ceiling only means something when there is no load to add instead. */}
      {mode === 'reps' && bw && !(c.weight != null && c.weight > 0) && (
        <div className="row cfgrow" style={{ marginBottom: 18 }}>
          <Stepper
            label="Top of the range"
            value={c.repsMax || 0}
            step={1}
            decimal={false}
            onChange={(v) => setC((x) => ({ ...x, repsMax: v }))}
          />
        </div>
      )}
      {mode === 'reps' && bw && !(c.weight != null && c.weight > 0) && (
        <div className="small dim" style={{ marginTop: -10, marginBottom: 18 }}>
          {c.repsMax != null && c.repsMax > 0
            ? `Reps climb to ${c.repsMax}, then a set is added and the reps start over. At ${MAX_BW_SETS} sets it asks you to add weight instead.`
            : 'Reps climb by one whenever every set was clean. Set a ceiling to add sets instead of reps forever.'}
        </div>
      )}
      {/* A pyramid already shapes every set; a drop-set or rest-pause would reshape them again. */}
      {mode === 'reps' && !pyramid && (
        <>
          <h4 className="sec">Set type</h4>
          <div className="sect-b" style={{ marginBottom: 8 }}>
            <SelectRow
              title="Intensifier"
              sheetTitle="Intensifier"
              value={c.intensifier?.type || ''}
              onChange={(v) =>
                setC((x) => ({
                  ...x,
                  intensifier: !v
                    ? undefined
                    : v === 'dropset'
                      ? {
                          type: 'dropset',
                          count: (x.intensifier?.type === 'dropset' && x.intensifier.count) || 1,
                          pct: (x.intensifier?.type === 'dropset' && x.intensifier.pct) || 20,
                        }
                      : // The activation set's own reps are whatever "Reps" above already says — a
                        // rest-pause plan only adds two new numbers: the total extra reps wanted past
                        // it, and the rest between the bursts that total gets split into.
                        v === 'cluster'
                        ? // A cluster set keeps the sets and reps above and cuts each set into mini-sets.
                          {
                            type: 'cluster',
                            size:
                              (x.intensifier?.type === 'cluster' && x.intensifier.size) ||
                              Math.min(3, Math.max(1, Math.round((x.reps || 9) / 3))),
                            restSec: x.intensifier?.type === 'cluster' ? x.intensifier.restSec : 20,
                          }
                        : {
                            type: 'restpause',
                            totalReps: (x.intensifier?.type === 'restpause' && x.intensifier.totalReps) || x.reps || 8,
                            restSec:
                              (x.intensifier && 'restSec' in x.intensifier && x.intensifier.restSec) ||
                              st.restPauseSec ||
                              15,
                          },
                }))
              }
              options={[
                { value: '', label: 'None' },
                { value: 'dropset', label: 'Drop-set' },
                { value: 'restpause', label: 'Rest-pause' },
                { value: 'cluster', label: 'Cluster' },
              ]}
            />
          </div>
          {c.intensifier?.type === 'dropset' && (
            <>
              {/* Reddit: drops on the last set only, planned once instead of added every session. */}
              <Segmented
                className="seg-drops"
                value={c.intensifier.on === 'last' ? 'last' : 'all'}
                onChange={(v) => patchDrop({ on: v === 'last' ? 'last' : undefined })}
                options={[
                  { value: 'all', label: 'Every set' },
                  { value: 'last', label: 'Last set only' },
                ]}
              />
              <div className="row cfgrow" style={{ marginBottom: 8, marginTop: 8 }}>
                <Stepper
                  label="Drops"
                  value={c.intensifier.count ?? null}
                  step={1}
                  min={1}
                  decimal={false}
                  onChange={(v) => patchDrop({ count: v })}
                />
                <Stepper
                  label="Weight drop (%)"
                  value={c.intensifier.pct ?? null}
                  step={5}
                  min={5}
                  decimal={false}
                  onChange={(v) => patchDrop({ pct: v })}
                />
              </div>
            </>
          )}
          {c.intensifier?.type === 'restpause' && (
            <div className="row cfgrow" style={{ marginBottom: 8 }}>
              <Stepper
                label="Rest-pause reps"
                value={c.intensifier.totalReps ?? null}
                step={1}
                min={1}
                decimal={false}
                onChange={(v) => patchRestPause({ totalReps: v })}
              />
              <Stepper
                label="Rest (s)"
                value={c.intensifier.restSec ?? null}
                step={5}
                min={5}
                decimal={false}
                onChange={(v) => patchRestPause({ restSec: v })}
              />
            </div>
          )}
          {c.intensifier?.type === 'cluster' && (
            <div className="row cfgrow" style={{ marginBottom: 8 }}>
              <Stepper
                label="Reps per mini-set"
                value={c.intensifier.size ?? null}
                step={1}
                min={1}
                decimal={false}
                onChange={(v) => patchCluster({ size: v })}
              />
              <Stepper
                label="Rest (s)"
                value={c.intensifier.restSec ?? null}
                step={5}
                min={5}
                decimal={false}
                onChange={(v) => patchCluster({ restSec: v })}
              />
            </div>
          )}
          {c.intensifier?.type && (
            <div className="small dim" style={{ marginTop: -2, marginBottom: 18 }}>
              {c.intensifier.type === 'dropset'
                ? c.intensifier.on === 'last'
                  ? `Your last set becomes a drop-set: after it, ${c.intensifier.count} drop(s) with no rest, each about ${c.intensifier.pct}% lighter. The other sets stay straight.`
                  : `Every set becomes a drop-set: after the main set, ${c.intensifier.count} drop(s) with no rest, each about ${c.intensifier.pct}% lighter.`
                : c.intensifier.type === 'cluster'
                  ? `Every set becomes a cluster: ${c.reps || 0} reps in mini-sets of ${c.intensifier.size}, ${c.intensifier.restSec}s to breathe between them, same weight throughout. Heavy work with fewer ugly last reps.`
                  : `Every set becomes rest-pause: ${c.reps || 0} reps to start, then ${c.intensifier.totalReps} more split into short bursts, ${c.intensifier.restSec}s rest before each, roughly halving each time.`}
            </div>
          )}
        </>
      )}
      {/* What a dumbbell weight means, for this routine's slot (cfg.dbLoad). Picking what the
        exercise already means drops the key, so the slot follows the exercise's default again. */}
      {isBellEx(ex) && !bw && mode !== 'cardio' && (
        <>
          <h4 className="sec">Weight means</h4>
          <DbLoadPicker
            ex={ex}
            cfg={c}
            value={dbLoadFor(st, { ...c, id: ex.id })}
            onChange={(v) => setC((x) => ({ ...x, dbLoad: v === dbLoadFor(st, ex.id) ? undefined : v }))}
          />
        </>
      )}
      {/* How the weight is plate-loaded and what the bar weighs — per exercise, not per plan, so
        it sits apart from the config fields above and writes straight to S.barWeights/S.loadKind. */}
      {/* What is typed above is held in the unit on screen; a switch converts it with the unit. */}
      {!cardio && (
        <>
          <h4 className="sec">Weight unit</h4>
          <ExUnitRow
            ex={ex}
            onChange={(before, after) =>
              setC((x) => viewTarget(after, ex.id, storedTarget(before, ex.id, x, seedStored)))
            }
          />
          <GymSplitRow ex={ex} />
        </>
      )}
      {mode === 'reps' && (
        <>
          <h4 className="sec">Plate loading</h4>
          <BarWeightEditor ex={ex} cfg={c} extra="Applies to this exercise everywhere, not just this plan." />
          {canHaveStack(ex) && !bw && (
            <>
              <h4 className="sec">Weight stack</h4>
              <StackEditor ex={ex} />
            </>
          )}
        </>
      )}
      {pyramid ? (
        <div className="small dim" style={{ marginBottom: 18 }}>
          Weight is up to you: pyramid sets are not progressed automatically.
        </div>
      ) : (
        <ProgressionFields
          ex={ex}
          mode={mode}
          c={c}
          setC={setC}
          routine={routine}
          unit={st.unit}
          perSide={perSide}
          bw={bw}
          fallback={profileRule(st)}
          freestyle={routine ? false : freestyle}
        />
      )}
      <textarea
        className="input"
        rows={3}
        maxLength={500}
        style={{ marginBottom: 18 }}
        placeholder={
          'Note (optional): loading cues, "bar only, then +1 plate/side each set", anything worth remembering'
        }
        value={c.note || ''}
        onChange={(e) => setC((x) => ({ ...x, note: e.target.value }))}
      />
      {/* What saving does, when it is neither of the two usual things: the routine editor's
        Replace (#110) seeds this sheet with the slot it replaces, and saving puts the exercise
        into that slot. */}
      <Button variant="primary" disabled={progressionStepInvalid} onClick={save}>
        {saveLabel || (existing ? 'Save' : 'Add to routine')}
      </Button>
      {ownEx(ex) && (
        <>
          <div style={{ height: 8 }} />
          <Button
            icon="pencil"
            onClick={() => {
              close()
              customExSheet(ex)
            }}
          >
            Edit or delete this exercise
          </Button>
        </>
      )}
      {/* The routine editor's counterpart to a workout's Swap (#110): another exercise in this
        slot, with the slot's sets, reps, weight, rule and note kept (lib/routines.ts). What was
        changed on this sheet and not saved is left behind, as closing it would. */}
      {onReplace && (
        <>
          <div style={{ height: 8 }} />
          <Button
            icon="swap"
            onClick={() => {
              close()
              onReplace()
            }}
          >
            Replace exercise
          </Button>
        </>
      )}
      {onDelete && (
        <>
          <div style={{ height: 8 }} />
          <Button
            variant="danger"
            onClick={() => {
              close()
              onDelete()
            }}
          >
            Remove from routine
          </Button>
        </>
      )}
    </>
  )
}
// `opts.backups`: the routine editor's sheet, where the slot's planned substitutes are picked.
export const exConfigSheet = (
  ex: Ex,
  existing: SlotCfg | null | undefined,
  onSave: (cfg: SlotCfg) => void,
  onDelete?: (() => void) | null,
  routine?: Routine | null,
  initial?: SlotCfg | null,
  onReplace?: (() => void) | null,
  saveLabel?: string,
  opts: { backups?: boolean; freestyle?: Freestyle | null } = {},
) =>
  ui().openSheet((close) => (
    <ExConfig
      ex={ex}
      existing={existing}
      initial={initial}
      onSave={onSave}
      onDelete={onDelete}
      onReplace={onReplace}
      routine={routine}
      saveLabel={saveLabel}
      backupsEditable={!!opts.backups}
      freestyle={opts.freestyle === 'add' || opts.freestyle === 'edit' ? opts.freestyle : false}
      close={close}
    />
  ))
