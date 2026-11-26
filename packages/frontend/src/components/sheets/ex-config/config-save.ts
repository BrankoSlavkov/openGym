// The slot the exercise config sheet saves, built from its draft (migration-plan.md, B7; was the
// sheet's save in ExConfigSheet.tsx). Framework-free; in the unit on screen, the caller turns it back
// into the profile's (lib/ex-unit.ts storedTarget).
import { normalizeTempo } from '../../../lib/tempo.ts'
import { EXIDX, isBodyweightEq } from '../../../lib/exercises.ts'
import { MAX_PLANNED_WARMUPS, type SlotCfg } from '../../../lib/history.ts'
import { withBackups } from '../../../lib/routine-backups.ts'
import { setBandsOf } from '../../../lib/bands.ts'
import { isBellEx, dbLoadOf } from '../../../lib/dumbbells.ts'
import { DENSITY_FLOOR } from '../../../lib/progression.ts'
import { normalizeRepRange } from '../../../lib/rep-range.ts'
import { isBackoff } from '../../../lib/backoff.ts'
import {
  normalizePyramid,
  normalizePyramidRest,
  normalizePyramidWeight,
  flatFromPyramid,
} from '../../../lib/pyramid.ts'
import { clampIncline, clampLevel } from '../../../lib/incline.ts'
import { warmupModeOf, ownRowsOf } from '../../../lib/warmup-ramp.ts'
import type { ExerciseMode, ProgressionPolicy } from '../../../lib/domain-types.ts'
import {
  backoffOffered,
  climbsRange,
  type ConfigDraft,
  intensifierToSave,
  setsMaxOf,
} from '../config/progression-core.ts'
import type { Ex } from '../shared/store.ts'

// The most a plan row can ask for. A typo of 999 sets saved as it was and the next workout drew
// 999 rows (41,000 nodes, 1.6 s per tick, QA 1.4.5); these are the limits a logged workout has
// anyway (lib/log-workout.ts LOG_LIMITS). Typing more settles on the limit when the field is left.
export const PLAN_MAX_SETS = 50
export const PLAN_MAX_REPS = 1000

/** What the sheet decided about the draft as it stands. */
export interface SaveShape {
  ex: Ex
  mode: ExerciseMode
  cardio: boolean
  bw: boolean
  perSide: boolean
  pyramid: boolean
  bandsOn: boolean
  policy: ProgressionPolicy
}

/** The parts every mode writes, each only when chosen, so a config that never touched them keeps its shape. */
function common(c: ConfigDraft, s: SaveShape) {
  const { ex, mode, bw, perSide } = s
  // Only carry progression settings that differ from the inherited default, so a plan file
  // stays readable and "follow the routine" keeps meaning exactly that.
  const prog: SlotCfg = {}
  if (c.prog) prog.prog = c.prog
  if (c.inc != null && c.inc > 0) prog.inc = c.inc
  // Epley deloading is configurable per occurrence, but the default stays omitted so older
  // plans retain their compact shape and keep the existing 90% behaviour.
  if (mode === 'reps' && !bw && (s.policy === 'linear' || climbsRange(s.policy))) {
    const deloadFactor = Math.max(0.5, Math.min(0.95, Number(c.deloadFactor) || 0.9))
    if (deloadFactor !== 0.9) prog.deloadFactor = deloadFactor
  }
  // Shorter rests: the floor, only when it is not the default.
  if (mode === 'reps' && s.policy === 'density') {
    const restMin = Math.max(15, Math.min(600, Math.round(Number(c.restMin)) || DENSITY_FLOOR))
    if (restMin !== DENSITY_FLOOR) prog.restMin = restMin
  }
  // `bodyweight` is written only when it differs from what the dataset already says. `side` used
  // to be dropped on switching to Time, but for a hold "per side" means doing the whole thing once
  // per side, so the flag survives the switch and buildWorkSets doubles the planned sets instead.
  const flags: SlotCfg = {}
  if (bw !== isBodyweightEq(ex.id)) flags.bodyweight = bw
  // Free text, e.g. a pyramid's per-set loading ("bar only, +1 plate/side each set").
  const note = (c.note || '').trim().slice(0, 500)
  const withNote = note ? { note } : {}
  // The slot's own warm-up choice (lib/warmup-ramp.ts): Auto, a block of its own or none, written
  // only when picked; otherwise the older count, or nothing and the slot follows Settings.
  const warmChoice = warmupModeOf(c)
  const ownRows = warmChoice === 'own' ? ownRowsOf(c) : []
  const warmupSets = warmChoice ? 0 : Math.max(0, Math.min(MAX_PLANNED_WARMUPS, Math.round(Number(c.warmupSets)) || 0))
  const withWarmups = warmChoice
    ? { warmup: warmChoice, ...(ownRows.length ? { warmupRows: ownRows } : {}) }
    : warmupSets
      ? { warmupSets }
      : {}
  // Per-exercise rest (issue #10): a positive value, or "No timer" as its own `restOff` (0 has
  // always meant the default).
  const restSec = Math.max(0, Math.round(Number(c.restSec)) || 0)
  const withRest = restSec ? { restSec } : c.restOff === true ? { restOff: true } : {}
  // What a dumbbell weight means in this slot (lib/dumbbells.ts), when the slot picked its own.
  const dbLoad = isBellEx(ex) && !bw ? dbLoadOf(c.dbLoad) : null
  const withMeant = dbLoad ? { dbLoad } : {}
  const withFailure = c.lastToFailure === true ? { lastToFailure: true } : {}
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
  // The warm-ups' own rest and the break between sides (lib/supersetFlow.ts warmupRestSecFor,
  // sideRestFor), and holds that start by themselves (lib/auto-holds.ts autoHoldsFor).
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
    ...(mode === 'time' && typeof c.autoHold === 'boolean' ? { autoHold: c.autoHold } : {}),
  }
  return { prog, flags, withNote, withWarmups, withRest, withMeant, withFailure, withSubs, withNext, withSetRests }
}

/** The slot to save. */
export function buildSlot(c: ConfigDraft, s: SaveShape): SlotCfg {
  const { mode, bw, perSide } = s
  const sets = Math.min(PLAN_MAX_SETS, Math.max(1, Math.round(Number(c.sets)) || (s.cardio ? 1 : 3)))
  const p = common(c, s)
  // The treadmill's grade, only when it has one, so a flat slot keeps the shape it had.
  const incline = clampIncline(c.incline)
  const level = clampLevel(c.level)
  if (s.cardio)
    return {
      sets,
      min: Math.max(1, Math.round(Number(c.min)) || 20),
      speed: Math.max(0, c.speed || 8),
      ...(incline != null && incline > 0 ? { incline } : {}),
      ...(level != null && level > 0 ? { level } : {}),
      ...p.withNote,
      ...p.withRest,
      ...p.withNext,
      ...p.withSubs,
    }
  const tail = { ...p.withNote, ...p.withWarmups, ...p.withRest, ...p.withSetRests, ...p.withMeant }
  if (mode === 'distance')
    return {
      sets,
      mode: 'distance',
      m: Math.max(1, Math.round(Number(c.m)) || 20),
      weight: Math.max(0, c.weight || 0),
      ...p.flags,
      ...tail,
      ...p.withFailure,
      ...p.withSubs,
    }
  if (mode === 'time')
    return {
      sets,
      mode: 'time',
      sec: Math.max(1, Math.round(Number(c.sec)) || 45),
      weight: Math.max(0, c.weight || 0),
      ...p.flags,
      ...(perSide ? { side: true } : {}),
      ...p.prog,
      ...tail,
      ...p.withFailure,
      ...p.withSubs,
    }
  return repsSlot(c, s, sets, p, tail)
}

function repsSlot(
  c: ConfigDraft,
  s: SaveShape,
  sets: number,
  p: ReturnType<typeof common>,
  tail: Partial<SlotCfg>,
): SlotCfg {
  const { ex, bw, perSide } = s
  const ranged = climbsRange(s.policy)
  // A unilateral target is stored even: the split has to divide, and a typed 15 would otherwise
  // plan seven reps on one side and eight on the other, every session.
  const typed = Math.max(1, Math.round(Number(c.reps)) || 10)
  const stride = perSide ? 2 : 1
  let reps = perSide ? Math.ceil(typed / stride) * stride : typed
  let range = null
  if (ranged) {
    range = normalizeRepRange(reps, c.repsMin, stride)
    reps = range.reps
  }
  // The bands each set starts with (lib/bands.ts), only on a band exercise and only when picked.
  const planBands = s.bandsOn && !perSide ? setBandsOf({ bands: c.bands }) : []
  const out: SlotCfg = {
    sets,
    mode: 'reps',
    reps,
    weight: Math.max(0, c.weight || 0),
    ...p.flags,
    ...(perSide ? { side: true } : {}),
    ...p.prog,
    ...tail,
    ...p.withSubs,
    ...(planBands.length ? { bands: planBands } : {}),
  }
  const tempo = normalizeTempo(c.tempo)
  if (tempo) out.tempo = tempo
  // The list is the prescription; sets and reps follow it, so everything that reads the flat
  // target (a config sheet reopened with the toggle off, older builds) still makes sense.
  const list = s.pyramid ? normalizePyramid(c.pyramid, stride) : []
  if (list.length) Object.assign(out, flatFromPyramid(list), { pyramid: list })
  const pyramidRest = list.length ? normalizePyramidRest(c.pyramidRest, list.length) : []
  if (pyramidRest.length) out.pyramidRest = pyramidRest
  const pyramidWeight = list.length && !bw ? normalizePyramidWeight(c.pyramidWeight, list.length) : []
  if (pyramidWeight.length) out.pyramidWeight = pyramidWeight
  if (ranged && range) out.repsMin = range.repsMin
  // Triple progression's set ceiling, written only when it is above the starting sets.
  if (s.policy === 'triple' && !list.length && setsMaxOf(c) > sets) out.setsMax = setsMaxOf(c)
  // A ceiling below the working reps would tell you to add a set on day one.
  if (bw && !((out.weight ?? 0) > 0) && c.repsMax != null && c.repsMax > 0)
    out.repsMax = Math.max(reps, Math.round(Number(c.repsMax)))
  // Every set in this exercise becomes a drop-set/rest-pause (buildSets stamps the rows), decided
  // here, in the plan, not re-decided live each time you train it.
  if (!list.length && c.intensifier && c.intensifier.type) out.intensifier = intensifierToSave(c.intensifier)
  // Back-off sets: written only when on, and only where the sheet offered them.
  if (c.backoff === true && backoffOffered(out, 'reps', ex, bw) && isBackoff({ ...out, backoff: true }))
    out.backoff = true
  // A pyramid has its own Max set for this, so the flag is not offered (or kept) there.
  if (!list.length) Object.assign(out, p.withFailure)
  return out
}
