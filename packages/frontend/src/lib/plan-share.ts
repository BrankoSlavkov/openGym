// Share a weekly plan.
//
// Two jobs:
//  1. A small, self-contained file a friend can import into THEIR openGym — just the
//     routines + the week schedule + the custom exercises those routines use. It never
//     carries workouts, weigh-ins or settings, and importing MERGES (adds routines with
//     fresh ids) so nothing the friend already has is touched.
//  2. A clean, printable page (Save as PDF) where a single exercise never splits across
//     a page break — each exercise, and each routine that fits, stays in one place.

import { cleanCircuit } from './circuit.ts'
import { normalizeTempo } from './tempo.ts'
import { warmupModeOf, cleanOwnRow, MAX_OWN_WARMUPS } from './warmup-ramp.ts'
import { EXIDX, canonicalExId, isBodyweightEq, isCustomEx } from './exercises.ts'
import { cleanBackups } from './routine-backups.ts'
import { cleanUrl } from './media-refs.ts'
import { modeOf, exLine, MAX_PLANNED_WARMUPS } from './history.ts'
import { deriveSessionName } from './session-merge.ts'
import { isPyramid, normalizePyramid, normalizePyramidRest, normalizePyramidWeight } from './pyramid.ts'
import { isBackoff } from './backoff.ts'
import { dbLoadOf } from './dumbbells.ts'
import { MAX_TRIPLE_SETS, POLICIES } from './progression.ts'
import { uid, todayISO, DAYN, weekOrder, weekStartOf, exCount, routineCount } from './format.ts'
import { exerciseNameFor, exerciseNameClass } from './exercise-name.ts'
import { convertStep, convertWeight } from './units.ts'
import { exUnitPin, withExUnit, viewTarget, exUnitOf } from './ex-unit.ts'
import { fmtSpeed, speedUnitOf } from './speed.ts'
import { clampIncline, hasIncline, clampLevel, hasLevel } from './incline.ts'
import { MUSCLES, MUSCLE_MODEL, inMuscleOrder } from './muscles.ts'
import { SG_NAME_MAX } from './superset-meta.ts'
import { esc, printShell, printDocument, probeMarks } from './print-doc.ts'
import { MEDIA_CREDIT, isPrintPicture, loadPrintPictures } from './print-pictures.ts'
import { normalizeAliases } from './exercise-aliases.ts'
import {
  bundleProgramme,
  importedProgramme,
  programmeById,
  programmeRoutineIds,
  programmesOf,
  IMPORT_MAX_PROGRAMMES,
} from './programmes.ts'
import type {
  AppState,
  CustomExercise,
  Intensifier,
  ProgressionPolicy,
  Routine,
  RoutineSlot,
  SpeedUnit,
  WeightUnit,
} from './domain-types.ts'
import type { ExerciseLike } from './exercises.ts'

type UnknownRecord = Record<string, unknown>
type PlanCustom = Omit<
  Pick<
    CustomExercise,
    'id' | 'n' | 'bp' | 'eq' | 'aliases' | 'desc' | 'url' | 'tg' | 'primaries' | 'secondaries' | 'muscleGroups' | 'mv'
  >,
  'eq'
> & { eq?: string }
type WeekEntry = string | string[]
type Week = Record<string, WeekEntry>
type PlanMarks = ReturnType<typeof probeMarks>
type PrintPictures = Record<string, string>
interface PlanPrintOptions {
  routineId?: string | null
  probe?: boolean
  pictures?: PrintPictures | null
}
interface PrintRowOptions {
  speedUnit: SpeedUnit
  ticks: boolean
  state?: AppState
}
interface PrintRoutineOptions extends Omit<PrintRowOptions, 'ticks'> {
  ticks?: boolean
  bare?: boolean
  lead?: string
  m: PlanMarks
  key: string
}

const isRecord = (data: unknown): data is UnknownRecord =>
  data !== null && typeof data === 'object' && !Array.isArray(data)

const PLAN_FMT = 1
// Programmes (#159) ride in a plan file as `programmes`, versioned on their own (`programme_fmt`)
// so the file stays a format-1 plan: an older app reads its routines and weekdays and skips them.
const PROGRAMME_FMT = 1
const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 0] // every getDay() index; only the reader's own
// screen puts them in an order (see weekOrder)
const NUMBERS = [
  'sets',
  'reps',
  'repsMin',
  'repsMax',
  'setsMax',
  'weight',
  'sec',
  'min',
  'speed',
  'm',
  'inc',
  'deloadFactor',
  'restMin',
  'nextRestSec',
] as const
const FLAGS = ['assisted', 'bodyweight', 'side', 'backoff', 'lastToFailure', 'nextRestOff', 'autoHold'] as const

// A plan's numbers are in the unit that wrote it. Missing unit is deliberately legacy-compatible:
// old files were read as already being in the recipient's unit, so keep their values unchanged.
const planUnit = (value: unknown): WeightUnit | null =>
  value === 'lbs' ? 'lb' : value === 'kg' || value === 'lb' ? value : null
const unitError = (): never => {
  throw new Error('this isn’t a RepLedger plan file')
}

function declaredPlanUnit(data: { unit?: unknown; weightUnit?: unknown }) {
  let declared: WeightUnit | null = null
  for (const key of ['unit', 'weightUnit'] as const) {
    if (data[key] == null) continue
    const unit = planUnit(data[key])
    if (!unit || (declared && declared !== unit)) unitError()
    declared = unit
  }
  return declared
}

function convertedExercise(e: RoutineSlot, sourceUnit: WeightUnit | null, destinationUnit: WeightUnit): RoutineSlot {
  if (!sourceUnit || sourceUnit === destinationUnit) return e
  const out = { ...e }
  if (out.weight != null) out.weight = convertWeight(out.weight, sourceUnit, destinationUnit)
  // A timed increment is seconds, not a load. Rep-mode increments are load overrides.
  if (modeOf(out) === 'reps' && out.inc != null && out.inc > 0)
    out.inc = convertStep(out.inc, sourceUnit, destinationUnit, 2)
  if (Array.isArray(out.pyramidWeight))
    out.pyramidWeight = out.pyramidWeight.map((w) => (w > 0 ? convertWeight(w, sourceUnit, destinationUnit) : w))
  return out
}

// Keep only the meaningful config fields, so the file stays small and readable.
function cleanEx(e: RoutineSlot): RoutineSlot {
  const o: RoutineSlot = { id: e.id, sets: e.sets }
  const mode = modeOf(e)
  if (mode === 'cardio') {
    // Written out for the same reason as 'time' below: swings set to cardio would otherwise
    // arrive as reps with no target (#640).
    o.mode = 'cardio'
    if (e.min != null) o.min = e.min
    if (e.speed != null) o.speed = e.speed
    if (hasIncline(e)) o.incline = clampIncline(e.incline) ?? undefined
    if (hasLevel(e)) o.level = clampLevel(e.level) ?? undefined
  } else if (mode === 'time') {
    // Written out even though 'reps' is the fallback for a non-cardio id: a plan file that
    // dropped the mode would turn a 45-second plank into a 45-rep one at the other end.
    o.mode = 'time'
    if (e.sec != null) o.sec = e.sec
    if (e.weight) o.weight = e.weight
  } else if (mode === 'distance') {
    // A carry or a sled by the metre (#1011): without the mode a shared 3 × 40 m farmer's walk
    // arrived at the default 20 m, and a lift switched to distance as reps with no reps.
    o.mode = 'distance'
    if (e.m != null) o.m = e.m
    if (e.weight) o.weight = e.weight
  } else {
    if (e.reps != null) o.reps = e.reps
    if (e.weight) o.weight = e.weight
    // Pyramid sets are the prescription itself; without them a "12 · 8 · 6 · Max · 12" arrives as 5 × 12.
    if (isPyramid(e)) {
      o.pyramid = normalizePyramid(e.pyramid)
      const rest = normalizePyramidRest(e.pyramidRest, o.pyramid.length)
      if (rest.length) o.pyramidRest = rest
      const weight = normalizePyramidWeight(e.pyramidWeight, o.pyramid.length)
      if (weight.length) o.pyramidWeight = weight
    }
  }
  // How the exercise is logged travels too (issues #31/#32) — the bodyweight flag only when
  // it disagrees with the catalogue, since agreeing is what the other end already assumes.
  if (e.bodyweight != null && e.bodyweight !== isBodyweightEq(e.id)) o.bodyweight = e.bodyweight
  // Reps work and timed holds (a per-side hold is an L and an R hold per set); never cardio.
  if (e.side && mode !== 'cardio') o.side = true
  // Progression settings travel with the plan — a shared Greyskull routine that arrives
  // without its rule is just a list of weights.
  if (e.prog) o.prog = e.prog
  if (e.inc != null && e.inc > 0) o.inc = e.inc
  // Back-off sets step down by that same step; written only when on (lib/backoff.js).
  if (isBackoff(e)) o.backoff = true
  // "Last set to failure" is how the exercise is prescribed too; only when on, never on cardio.
  if (e.lastToFailure === true && mode !== 'cardio') o.lastToFailure = true
  // Epley deload factor is a per-occurrence progression setting. Omit the default so older
  // exports remain compact and importing them preserves the default 90% behaviour.
  if (e.deloadFactor != null && Number(e.deloadFactor) !== 0.9) o.deloadFactor = e.deloadFactor
  // What a dumbbell weight means in this slot (lib/dumbbells.js): without it "20 each" arrives
  // as a bare 20 and the other end counts half the volume.
  const dbLoad = dbLoadOf(e.dbLoad)
  if (dbLoad) o.dbLoad = dbLoad
  if (e.repsMin != null) o.repsMin = e.repsMin
  // Triple progression's set ceiling (progression.ts tripleSetsOf), rep work only.
  if (mode === 'reps' && e.setsMax != null && e.setsMax > 0)
    o.setsMax = Math.min(MAX_TRIPLE_SETS, Math.round(e.setsMax))
  if (e.repsMax != null) o.repsMax = e.repsMax
  // Shorter rests' floor (progression.ts densityRestOf), rep work only.
  if (mode === 'reps' && e.restMin != null && e.restMin > 0) o.restMin = Math.round(e.restMin)
  // The exercise's own rest (issue #10) is part of how it is prescribed, so it travels too —
  // only when set, so a plan that never asked for one leaves the recipient's own default
  // timer in charge. parsePlan and mergePlan carry it through by spread.
  if (e.restSec != null && e.restSec > 0) o.restSec = e.restSec
  else if (e.restOff === true) o.restOff = true // "No timer" for this exercise
  if (e.warmupRestSec != null && e.warmupRestSec > 0) o.warmupRestSec = e.warmupRestSec // the ramp's own rest travels with the work rest
  // The warm-ups' "no timer" and the break between sides travel the same way, only when set.
  // Planned substitutes (lib/routine-backups.js): the catalogue's only, since the other end may
  // not have someone's own exercises.
  const subs = cleanBackups(e.subs, e.id, (id) => !!EXIDX[id] && !isCustomEx(EXIDX[id]))
  if (subs.length) o.subs = subs
  if (e.warmupRestOff === true) o.warmupRestOff = true
  if (e.side && e.sideRestOff === true) o.sideRestOff = true
  else if (e.side && e.sideRestSec != null && e.sideRestSec > 0) o.sideRestSec = e.sideRestSec
  if (e.sg) {
    o.sg = e.sg
    // A superset's name and its rest between rounds (#292) ride on every member, so they travel
    // with the group; without them a shared "Arms · 90 s" arrives nameless, resting the default.
    const name = cleanSgName(e.sgName),
      rest = cleanRestSec(e.sgRest)
    if (name) o.sgName = name
    if (rest) o.sgRest = rest
    // A circuit, AMRAP, EMOM or intervals (lib/circuit.js) is how the group is done, so it travels too.
    const circuit = cleanCircuit(e.sgCircuit)
    if (circuit) o.sgCircuit = circuit
  }
  if (e.note) o.note = e.note
  // The lifting tempo (#572) is how the exercise is prescribed too; reps work only.
  const tempo = normalizeTempo(e.tempo)
  if (mode === 'reps' && tempo) o.tempo = tempo
  const warm = cleanWarmupSets(e.warmupSets)
  if (warm) o.warmupSets = warm
  // The warm-up choice and a block of your own (lib/warmup-ramp.js) travel with the routine: the
  // rows are shares of the work weight, so they mean the same in either unit.
  Object.assign(o, cleanWarmupChoice(e))
  // Drop-sets and rest-pause are part of how the exercise is prescribed, not a logging detail.
  // Without this a shared "3x5 with a double drop" arrived at the other end as a plain 3x5,
  // silently — parsePlan's `dropped` counter only tracks exercises it cannot resolve at all.
  const intens = cleanIntensifier(e.intensifier)
  if (intens) o.intensifier = intens
  return o
}

/** Clamped the same way buildSets clamps it on the way out — the stepper showed a hand-edited
 *  plan file's "999" verbatim, because the clamp only happened when the rows were built. */
function cleanWarmupSets(v: unknown) {
  const n = Math.round(Number(v)) || 0
  return n > 0 ? Math.min(MAX_PLANNED_WARMUPS, n) : 0
}

/** The slot's warm-up choice and its own rows, cleaned, as fields to spread (none when it follows Settings). */
function cleanWarmupChoice(e: { warmup?: unknown; warmupRows?: unknown }): Pick<RoutineSlot, 'warmup' | 'warmupRows'> {
  const token = e.warmup
  const mode = warmupModeOf({ warmup: token === 'auto' || token === 'none' || token === 'own' ? token : undefined })
  if (!mode) return {}
  const rows =
    mode === 'own' && Array.isArray(e.warmupRows)
      ? e.warmupRows
          .filter(isRecord)
          .map(cleanOwnRow)
          .filter((row) => row !== null)
          .slice(0, MAX_OWN_WARMUPS)
      : []
  return { warmup: mode, ...(rows.length ? { warmupRows: rows } : {}) }
}

/** A positive whole number of seconds or nothing — the same gate cleanEx applies on the way
 *  out, so a hand-edited plan file can't hand the rest timer a string or a negative. */
function cleanRestSec(v: unknown) {
  const n = Math.round(Number(v)) || 0
  return n > 0 ? n : 0
}

/** A superset name as setSupersetMeta writes it: a trimmed string of at most SG_NAME_MAX, or nothing. */
function cleanSgName(v: unknown) {
  return typeof v === 'string' ? v.trim().slice(0, SG_NAME_MAX) : ''
}

/** Keep the floors the config sheet and applyIntensifierPlan already enforce, and nothing else:
 *  a plan file is someone else's data, so anything unrecognised is dropped rather than trusted. */
function cleanIntensifier(x: unknown): Intensifier | null {
  if (!isRecord(x)) return null
  const type = x.type
  if (type === 'dropset') {
    // `on: 'last'`: only the last work set drops (Reddit); left out, every set does, as before.
    return {
      type,
      count: Math.max(1, Math.round(Number(x.count)) || 1),
      pct: Math.max(5, Math.round(Number(x.pct)) || 20),
      ...(x.on === 'last' ? { on: 'last' } : {}),
    }
  }
  if (type === 'restpause') {
    return {
      type,
      totalReps: Math.max(1, Math.round(Number(x.totalReps)) || 1),
      restSec: Math.max(5, Math.round(Number(x.restSec)) || 15),
    }
  }
  if (type === 'cluster') {
    return {
      type,
      size: Math.min(50, Math.max(1, Math.round(Number(x.size)) || 3)),
      restSec: Math.max(5, Math.round(Number(x.restSec)) || 20),
    }
  }
  return null
}

// The muscles the map can draw, plus the one label the form gives a cardio exercise.
// The whole shoulder ('deltoids') still travels: an exercise nobody split into heads yet (#638).
const CUSTOM_MUSCLES = new Set([...MUSCLES, 'deltoids', 'cardiovascular system'])
const muscleList = (v: unknown) =>
  inMuscleOrder([
    ...new Set((Array.isArray(v) ? v : []).filter((m): m is string => typeof m === 'string' && CUSTOM_MUSCLES.has(m))),
  ])

/** A custom exercise with its own metadata — equipment, muscles, description — in the shape
 *  CustomExForm writes, minus the recipient-side `custom`/`sm` fields mergePlan adds. The bundle
 *  used to carry only {id, n, bp}, so the exercise arrived with an empty equipment tag, no muscle
 *  credit, and (stored without `custom: true`) no way to edit or delete it (QA C7). The same gate
 *  runs on the way in as on the way out, since a plan file is someone else's data: only muscles the
 *  map can draw, a secondary never repeating a primary, the way the form itself enforces. Fields
 *  that are empty stay absent, so a file written before this change reads the same as one after. */
function cleanCustom(c: UnknownRecord): PlanCustom | null {
  if (typeof c.id !== 'string' || !c.id) return null
  const o: PlanCustom = { id: c.id, n: typeof c.n === 'string' ? c.n : '', bp: typeof c.bp === 'string' ? c.bp : '' }
  const aliases = normalizeAliases(c.aliases)
  if (aliases.length) o.aliases = aliases
  if (typeof c.desc === 'string' && c.desc) o.desc = c.desc
  // The link to a video or guide travels with a shared plan (#246), cleaned both ways like any
  // other field of someone else's file; the exercise's own photo or video never does — it is a
  // file on the sender's device and server, and a plan file is plain JSON.
  const url = cleanUrl(c.url)
  if (url) o.url = url
  if (typeof c.eq === 'string' && c.eq) o.eq = c.eq
  // From before the 1.4.5 split (no `mv: 2`, an older app's file or exercise): "Lats & upper back"
  // was one muscle, so it is both, and what goes on is in the new model and says so.
  const split = (list: unknown) =>
    c.mv === MUSCLE_MODEL || !Array.isArray(list)
      ? list
      : list.flatMap((m) => (m === 'upper-back' ? ['lats', 'upper-back'] : [m]))
  const prim = muscleList(split(c.primaries))
  const sm = muscleList(split(c.secondaries)).filter((m) => !prim.includes(m))
  // `tg` is the legacy single primary; the form keeps it equal to the first primary.
  const tg = prim[0] || (typeof c.tg === 'string' && CUSTOM_MUSCLES.has(c.tg) ? c.tg : '')
  if (tg) o.tg = tg
  if (prim.length) o.primaries = prim
  if (sm.length) o.secondaries = sm
  if (prim.length || sm.length) {
    o.muscleGroups = [...prim, ...sm]
    o.mv = MUSCLE_MODEL
  }
  return o
}

/** Build the shareable bundle: every routine, the week schedule, referenced customs. */
export function buildPlanBundle(S: AppState, name?: string | null) {
  const unit = planUnit(S.unit == null ? 'kg' : S.unit)
  if (!unit) unitError()
  const routines = (S.routines || []).map((r) => ({
    id: r.id,
    name: r.name,
    emoji: r.emoji,
    ...(r.prog ? { prog: r.prog } : {}),
    ...(r.excludeFromProgression === true ? { excludeFromProgression: true } : {}),
    ex: (r.ex || []).map(cleanEx),
  }))
  const usedIds = new Set(routines.flatMap((r) => r.ex.map((e) => e.id)))
  const customEx = (S.customEx || []).flatMap((c) => {
    const clean = usedIds.has(c.id) ? cleanCustom({ ...c }) : null
    return clean ? [clean] : []
  })
  // A weekday can hold several routines (merge order preserved). `[].concat` normalises a
  // legacy scalar id to a one-element list, so a bundle written before this change and one
  // written after are read the same way at the other end.
  const week: Week = {}
  for (const d of WEEK_DAYS) {
    const day = S.week?.[d]
    if (day?.length) week[d] = typeof day === 'string' ? [day] : day.slice()
  }
  const programmes = programmesOf(S)
    .map(bundleProgramme)
    .filter((p) => p !== null)
  // The plan's exercises that are shown in a weight unit of their own (#657), so a shared lb
  // machine arrives as one. The numbers stay in the file's `unit`; an older app skips the map.
  const exUnit: Record<string, WeightUnit> = Object.fromEntries(
    [...usedIds].flatMap((id) => {
      const unit = exUnitPin(S, id)
      return unit ? [[id, unit]] : []
    }),
  )
  return {
    opengym_plan: PLAN_FMT,
    exported: todayISO(),
    name: name || '',
    unit,
    week,
    routines,
    customEx,
    ...(Object.keys(exUnit).length ? { exUnit } : {}),
    ...(programmes.length ? { programme_fmt: PROGRAMME_FMT, programmes } : {}),
  }
}

/**
 * One programme as a plan file: its routines, its weekdays as the file's week (what an older app
 * imports as the schedule), and the programme itself. Null for an unknown id.
 */
export function buildProgrammeBundle(S: AppState, id: string) {
  const p = programmeById(S, id)
  if (!p) return null
  const ids = new Set(programmeRoutineIds(S, p))
  const sub = {
    ...S,
    routines: (S.routines || []).filter((r) => ids.has(r.id)),
    week: p.days || {},
    programmes: { [p.id]: p },
  }
  return buildPlanBundle(sub, p.name)
}

/** Validate and normalize a plan file. Legacy plans can omit a unit and use a single routine id per day. */
export function parsePlan(raw: unknown, destinationUnit: unknown = 'kg') {
  const notPlan = () => Object.assign(new Error('this isn’t a RepLedger plan file'), { code: 'not-plan' })
  let data: unknown = raw
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw)
    } catch {
      throw notPlan()
    }
  }
  const destination = planUnit(destinationUnit)
  if (!isRecord(data) || !data.opengym_plan || !Array.isArray(data.routines) || !destination) throw notPlan()
  const plan = planContents(data, destination, true)
  return {
    ...plan,
    routineCount: plan.routines.length,
    exerciseCount: plan.routines.reduce((n, r) => n + r.ex.length, 0),
    scheduledDays: WEEK_DAYS.filter((d) => plan.week[d]?.length).length,
  }
}

const progression = (value: unknown): ProgressionPolicy | undefined => POLICIES.find((policy) => policy === value)

function numericSetting(value: unknown): number | undefined {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return undefined
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

function sharedSlot(e: UnknownRecord, id: string, known: ReadonlySet<string>): RoutineSlot {
  const slot: RoutineSlot = { id }
  for (const key of NUMBERS) {
    const value = numericSetting(e[key])
    if (value !== undefined) slot[key] = value
  }
  for (const key of FLAGS) {
    const value = e[key]
    if (typeof value === 'boolean') slot[key] = value
  }
  if (typeof e.mode === 'string') slot.mode = e.mode
  if (typeof e.note === 'string') slot.note = e.note
  if (Array.isArray(e.bands)) slot.bands = e.bands.filter((band): band is string => typeof band === 'string')
  if (isRecord(e.preType)) {
    const { sets, sg, sgName, sgRest } = e.preType
    slot.preType = {
      sets: numericSetting(sets),
      sg: typeof sg === 'string' || sg === null ? sg : undefined,
      sgName: typeof sgName === 'string' ? sgName : undefined,
      sgRest: numericSetting(sgRest),
    }
  }
  const prog = progression(e.prog)
  if (prog) slot.prog = prog
  const dbLoad = dbLoadOf(e.dbLoad)
  if (dbLoad) slot.dbLoad = dbLoad
  const warm = cleanWarmupSets(e.warmupSets)
  const intens = cleanIntensifier(e.intensifier)
  const rest = cleanRestSec(e.restSec)
  const warmRest = cleanRestSec(e.warmupRestSec)
  const sideRest = cleanRestSec(e.sideRestSec)
  const incline = clampIncline(e.incline)
  const level = clampLevel(e.level)
  const subs = cleanBackups(
    Array.isArray(e.subs) ? e.subs.map((x: unknown) => (typeof x === 'string' ? canonicalExId(x) : x)) : [],
    id,
    (x: string) => !known.has(x) && !!EXIDX[x] && !isCustomEx(EXIDX[x]),
  )
  const pyramid = normalizePyramid(e.pyramid)
  const pyramidRest = pyramid.length ? normalizePyramidRest(e.pyramidRest, pyramid.length) : []
  const pyramidWeight = pyramid.length ? normalizePyramidWeight(e.pyramidWeight, pyramid.length) : []
  const tempo = normalizeTempo(e.tempo)
  Object.assign(slot, cleanWarmupChoice(e))
  if (pyramid.length) slot.pyramid = pyramid
  if (pyramidRest.length) slot.pyramidRest = pyramidRest
  if (pyramidWeight.length) slot.pyramidWeight = pyramidWeight
  if (warm) slot.warmupSets = warm
  if (intens) slot.intensifier = intens
  if (rest) slot.restSec = rest
  else if (e.restOff === true) slot.restOff = true
  if (e.warmupRestOff === true) slot.warmupRestOff = true
  else if (warmRest) slot.warmupRestSec = warmRest
  if (slot.side && e.sideRestOff === true) slot.sideRestOff = true
  else if (sideRest) slot.sideRestSec = sideRest
  if (subs.length) slot.subs = subs
  if (incline !== null && incline > 0) slot.incline = incline
  if (level !== null && level > 0) slot.level = level
  if (tempo) slot.tempo = tempo
  if (typeof e.sg === 'string' && e.sg) {
    slot.sg = e.sg
    const name = cleanSgName(e.sgName)
    const rest = cleanRestSec(e.sgRest)
    const circuit = cleanCircuit(e.sgCircuit)
    if (name) slot.sgName = name
    if (rest) slot.sgRest = rest
    if (circuit) slot.sgCircuit = circuit
  }
  return slot
}

// Both plan files and coach proposals cross this boundary. File previews count unknown exercises
// as dropped. Applying a proposal keeps ids from the validated proposal and the profile.
function planContents(data: UnknownRecord, destination: WeightUnit, checkExerciseIds: boolean) {
  const sourceUnit = declaredPlanUnit(data)
  const customEx = (Array.isArray(data.customEx) ? data.customEx : [])
    .filter(isRecord)
    .map(cleanCustom)
    .filter((row) => row !== null)
  const known = new Set(customEx.map((c) => c.id))
  let dropped = 0
  const routines: Routine[] = []
  for (const r of Array.isArray(data.routines) ? data.routines.filter(isRecord) : []) {
    if (!Array.isArray(r.ex)) continue
    const ex: RoutineSlot[] = []
    const rows: unknown[] = r.ex
    for (const row of rows) {
      if (
        !isRecord(row) ||
        typeof row.id !== 'string' ||
        (checkExerciseIds && !known.has(row.id) && !Object.hasOwn(EXIDX, row.id))
      ) {
        dropped++
        continue
      }
      const id = known.has(row.id) ? row.id : canonicalExId(row.id)
      ex.push(convertedExercise(sharedSlot(row, id, known), sourceUnit, destination))
    }
    const prog = progression(r.prog)
    routines.push({
      id: typeof r.id === 'string' ? r.id : '',
      name: typeof r.name === 'string' ? r.name : '',
      ...(typeof r.emoji === 'string' ? { emoji: r.emoji } : {}),
      ...(prog ? { prog } : {}),
      ...(r.excludeFromProgression === true ? { excludeFromProgression: true } : {}),
      ex,
    })
  }
  const week: Week = {}
  if (isRecord(data.week)) {
    for (const d of WEEK_DAYS) {
      const ids = data.week[d]
      if (typeof ids === 'string') week[d] = ids
      else if (Array.isArray(ids)) week[d] = ids.filter((id): id is string => typeof id === 'string')
    }
  }
  const inPlan = new Set(routines.flatMap((r) => r.ex.map((e) => e.id)))
  const exUnit: Record<string, WeightUnit> = {}
  if (isRecord(data.exUnit)) {
    for (const [rawId, unit] of Object.entries(data.exUnit)) {
      const id = known.has(rawId) ? rawId : canonicalExId(rawId)
      if ((unit === 'kg' || unit === 'lb') && inPlan.has(id)) exUnit[id] = unit
    }
  }
  return {
    name: typeof data.name === 'string' ? data.name.trim() : '',
    routines,
    week,
    exUnit,
    customEx,
    dropped,
    programmes:
      Array.isArray(data.programmes) && !(Number(data.programme_fmt) > PROGRAMME_FMT)
        ? data.programmes.filter(isRecord).slice(0, IMPORT_MAX_PROGRAMMES)
        : [],
    unit: destination,
    sourceUnit,
    destinationUnit: destination,
  }
}

/** Merge a plan into a draft. Routines get fresh ids; the supplied week replaces the schedule only on request. */
export function mergePlan(s: AppState, bundle: unknown, { schedule }: { schedule?: boolean } = {}) {
  const destination = planUnit(s.unit ?? 'kg')
  if (!destination || !isRecord(bundle)) return unitError()
  const source = planContents(bundle, destination, false)
  const customEx = (s.customEx ??= [])
  const exIdMap = new Map<string, string>()
  for (const clean of source.customEx) {
    const same = customEx.find((x) => (x.n || '').toLowerCase() === clean.n.toLowerCase() && x.bp === clean.bp)
    if (same) {
      exIdMap.set(clean.id, same.id)
      continue
    }
    const id = uid()
    exIdMap.set(clean.id, id)
    customEx.push({ ...clean, id, ...(clean.secondaries ? { sm: clean.secondaries } : {}), custom: true })
  }
  const ridMap = new Map<string, string>()
  const routines = (s.routines ??= [])
  const ids = source.routines.map((r) => {
    const id = uid()
    ridMap.set(r.id, id)
    routines.push({
      ...r,
      id,
      name: r.name || 'Shared routine',
      ex: r.ex.map((e) => ({ ...e, id: exIdMap.get(e.id) || canonicalExId(e.id) })),
    })
    return id
  })
  if (schedule) {
    const week = (s.week ??= {})
    for (const d of WEEK_DAYS) delete week[d]
    for (const [d, val] of Object.entries(source.week)) {
      const ids = (Array.isArray(val) ? val : [val]).map((oldId) => ridMap.get(oldId)).filter((id) => id !== undefined)
      if (ids.length) week[d] = ids
    }
  }
  // Respect the recipient's existing unit choice for an exercise.
  for (const [id, u] of Object.entries(source.exUnit)) {
    const nid = exIdMap.get(id) || canonicalExId(id)
    if (s.exUnit && typeof s.exUnit === 'object' && s.exUnit[nid]) continue
    s.exUnit = withExUnit(s.exUnit, nid, u)
  }
  let programmes = 0
  const routineIds = Object.fromEntries(ridMap)
  const exerciseIds = Object.fromEntries(exIdMap)
  for (const p of source.programmes) {
    const got = importedProgramme(p, routineIds, exerciseIds)
    if (!got) continue
    s.programmes = { ...(s.programmes && typeof s.programmes === 'object' ? s.programmes : {}), [got.id]: got }
    programmes++
  }
  return { routines: ids.length, ids, programmes }
}

/* ------------------------------- printable PDF ------------------------------- */

// One exercise's scheme, e.g. "3 × 8–12 · 60 kg · drop-set 1× −20%", "3 × 0:45" or
// "2 × 20 min @ 8 km/h" — the speed in the profile's unit (lib/speed.js), like the weight. The
// reps half is exLine's, so a double-progression range prints as the range it is ("8–12", not
// the top alone) and a per-side split reads "8/side" exactly as the routine editor shows it.
// As parts: the sets line, then what comes on top of it, each printed on a line of its own so the
// sets line never wraps in the middle of "4 × 12 · 35 kg".
function schemeParts(e: RoutineSlot, unit: WeightUnit, speedUnit: SpeedUnit) {
  const sets = e.sets || 1
  const mode = modeOf(e)
  if (mode === 'cardio') {
    const body = `${e.min || 20} min @ ${fmtSpeed(e.speed || 8, speedUnit)}`
    return [sets > 1 ? `${sets} × ${body}` : body]
  }
  const line = exLine({ ...e, reps: e.reps ?? 10 }, unit, speedUnit)
  const extras = [intensifierLine(e.intensifier), e.lastToFailure === true ? 'Last set to failure' : ''].filter(Boolean)
  return [line, ...extras]
}
// The extra lines keep their " · " in the text (hidden on paper), so copied text reads as one line.
const schemeHTML = (parts: readonly string[]) =>
  parts
    .map((p, i) =>
      i === 0
        ? `<span class="s-main">${esc(p)}</span>`
        : `<span class="s-x"><span class="sep"> · </span>${esc(p)}</span>`,
    )
    .join('')

// A drop-set or rest-pause is how the exercise is prescribed, so the printout names it — the
// sheet at the rack otherwise reads as plain straight sets.
function intensifierLine(x?: Intensifier | null | undefined) {
  const intens = cleanIntensifier(x)
  if (!intens) return ''
  return intens.type === 'dropset'
    ? `${'Drop-set'} ${intens.count}× −${intens.pct}%` + (intens.on === 'last' ? ` (${'last set'})` : '')
    : intens.type === 'cluster'
      ? `${'Cluster'} ${intens.size} ${'reps'} · ${intens.restSec}s`
      : `${'Rest-pause'} ${intens.totalReps} ${'reps'}`
}

// Group consecutive exercises sharing a superset id into rendered units.
function units(ex: readonly RoutineSlot[]) {
  const out: RoutineSlot[][] = []
  for (const e of ex) {
    const previous = out.at(-1)
    if (previous && e.sg && previous[0]?.sg === e.sg) previous.push(e)
    else out.push([e])
  }
  return out
}

/** An exercise's printed name and its casing class. Shared with the workout printouts. */
export function printedName(ex?: ExerciseLike | null | undefined, fallback?: string | null) {
  if (!ex) return { name: fallback || 'Unknown exercise', en: '', cls: '' }
  return { name: exerciseNameFor(ex), en: '', cls: exerciseNameClass(ex) }
}

// One exercise row. `n` is its number in the routine; `ticks` draws a box per set to tick off at
// the gym (the single-routine sheet, which is the one you take with you).
function exerciseHTML(
  stored: RoutineSlot,
  n: number,
  profile: WeightUnit,
  { speedUnit, ticks, state }: PrintRowOptions,
) {
  // In the exercise's own weight unit when it has one (#657).
  const e = state ? viewTarget(state, stored.id, stored) : stored
  const unit = state ? exUnitOf(state, stored.id) : profile
  const ex = EXIDX[e.id]
  const { name, en, cls } = printedName(ex)
  // Set apart by a real space: glued to the name, "capitalize" read the two as
  // one word and printed "Curlupper Legs".
  const part = ex && ex.bp && ex.bp !== 'cardio' ? ` <span class="part">${esc(ex.bp)}</span>` : ''
  const boxes = ticks ? `<div class="ticks">${'<i></i>'.repeat(Math.min(12, Math.max(1, e.sets || 1)))}</div>` : ''
  return (
    `<div class="ex"><div class="ex-num">${n}</div><div class="ex-main">` +
    `<div class="ex-n ${ex ? cls : ''}">${esc(name)}${part}</div>` +
    (en ? `<div class="ex-en">${esc(en)}</div>` : '') +
    (e.note ? `<div class="ex-note">${esc(e.note)}</div>` : '') +
    `</div><div class="ex-s">${schemeHTML(schemeParts(e, unit, speedUnit))}${boxes}</div></div>`
  )
}

// A routine as a run of blocks that each stay whole on a page: one per exercise, one per superset.
// The routine's heading (and, for the first routine, the section heading above it) travels inside
// the first block, so it can never be stranded at the bottom of a page with its exercises overleaf.
// The routine itself may run over a page: holding all of it together left whole pages blank.
function routineHTML(
  r: Routine,
  unit: WeightUnit,
  { bare = false, speedUnit, ticks = false, lead = '', m, key, state }: PrintRoutineOptions,
) {
  let n = 0
  const list = units(r.ex)
  const blocks = list.map((u, bi) => {
    const items = u.map((e) => exerciseHTML(e, ++n, unit, { speedUnit, ticks, state })).join('')
    const body = u.length > 1 ? `<div class="ss"><div class="ss-tag">${esc('Superset')}</div>${items}</div>` : items
    const id = `${key}-${bi}`
    const head =
      bi === 0
        ? lead +
          (bare
            ? ''
            : `${m.h(id)}<div class="r-head"><h2>${esc(r.name)}</h2><span class="r-count">${esc(exCount(r.ex.length))}</span></div>`)
        : ''
    return `<div class="keep">${m.s(id)}${head}${body}${m.e(id)}</div>`
  })
  if (!blocks.length)
    blocks.push(
      `<div class="keep">${lead}${bare ? '' : `<div class="r-head"><h2>${esc(r.name)}</h2></div>`}<div class="none">${esc('No exercises yet.')}</div></div>`,
    )
  return `<section class="routine">${blocks.join('')}</section>`
}

function weekHTML(S: AppState, m: PlanMarks) {
  // The printout is read by whoever exported it, so the week runs in their order.
  const rows = weekOrder(weekStartOf(S))
    .map((d) => {
      const week = S.week?.[d]
      const names = (Array.isArray(week) ? week : week ? [week] : [])
        .map((id) => S.routines?.find((x) => x.id === id)?.name)
        .filter((name): name is string => !!name)
      const val = names.length ? esc(deriveSessionName(names)) : `<span class="rest">${esc('Rest')}</span>`
      return `<tr><th scope="row">${esc(DAYN[d])}</th><td>${val}</td></tr>`
    })
    .join('')
  return `<div class="keep">${m.s('week')}${m.h('week')}<h3 class="sec-h first">${esc('Week schedule')}</h3><table class="week">${rows}</table>${m.e('week')}</div>`
}

const PLAN_CSS = `
  .routine { margin-bottom: 8pt; }
  .r-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10pt; margin: 14pt 0 2pt; padding-bottom: 4pt; border-bottom: 1.5px solid var(--ink); }
  .r-head h2 { font-size: 13pt; letter-spacing: -.01em; margin: 0; overflow-wrap: anywhere; }
  .r-count { font-size: 8pt; color: var(--muted); white-space: nowrap; }

  .ex { display: flex; align-items: flex-start; gap: 8pt; padding: 6pt 0; border-bottom: 1px solid var(--rule-soft); }
  .ex-num { flex: none; width: 14pt; height: 14pt; margin-top: 1pt; border-radius: 50%; background: var(--tint); color: var(--muted);
    font-size: 7pt; font-weight: 700; line-height: 14pt; text-align: center; }
  .ex-main { flex: 1 1 auto; min-width: 0; }
  .ex-n { font-weight: 600; overflow-wrap: anywhere; }
  .ex-n.capitalize { text-transform: capitalize; }
  .ex-n .part { display: inline-block; text-transform: none; color: var(--faint); font-weight: 400; font-size: 8pt; margin-inline-start: 3pt; }
  .ex-n .part::first-letter { text-transform: uppercase; }
  .ex-en { color: var(--faint); font-size: 8pt; text-transform: capitalize; overflow-wrap: anywhere; }
  .ex-note { color: var(--ink-2); font-size: 8.5pt; margin-top: 2pt; font-style: italic; }
  .ex-s { flex: none; max-width: 46%; text-align: end; color: var(--ink-2); font-weight: 500; }
  .ex-s .s-main { display: block; white-space: nowrap; }
  .ex-s .s-x { display: block; font-size: 8pt; font-weight: 400; color: var(--muted); }
  .ex-s .sep { display: none; }
  .ticks { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 3pt; margin-top: 4pt; }
  .ticks i { display: block; width: 9pt; height: 9pt; border: 1px solid #c4c9d2; border-radius: 2pt; }

  .ss { border-inline-start: 2.5pt solid var(--lime); padding-inline-start: 8pt; margin: 4pt 0; }
  .ss-tag { font-size: 7pt; letter-spacing: .1em; text-transform: uppercase; color: var(--lime-ink); font-weight: 700; padding-top: 5pt; }
  .ss .ex:last-child { border-bottom: 0; }

  table.week th { width: 32%; text-transform: none; letter-spacing: 0; font-size: 9pt; color: var(--ink); font-weight: 600; padding: 4pt 8pt 4pt 0; border-bottom: 1px solid var(--rule-soft); }
  table.week td { padding: 4pt 0; }
  table.week tr:last-child th, table.week tr:last-child td { border-bottom: 0; }
  .rest { color: var(--faint); }
`

// ---- with pictures (#817): a grid of cells, two to a row, like the paper plan a gym hands out ----
// Each row is one block that stays whole on a page; the routine's heading travels in its first
// row, as in the list. The row is a CSS table (two cells of equal height), the picture sits on the
// leading side of its cell with the name, sets, rest and note beside it: at 27 mm the picture
// reads at a glance and a cell stays short enough for five or six rows to a page.
const restText = (sec: number) =>
  sec < 60 ? sec + 's' : Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')

function cellHTML(
  stored: RoutineSlot,
  n: number,
  profile: WeightUnit,
  { speedUnit, ticks, state, pictures }: PrintRowOptions & { pictures: PrintPictures },
) {
  const e = state ? viewTarget(state, stored.id, stored) : stored
  const unit = state ? exUnitOf(state, stored.id) : profile
  const ex = EXIDX[e.id]
  const { name, en, cls } = printedName(ex)
  const part = ex && ex.bp && ex.bp !== 'cardio' ? ` <span class="part">${esc(ex.bp)}</span>` : ''
  const pic = pictures[stored.id]
  const restSec = Math.round(Number(e.restSec))
  const rest =
    restSec > 0 && modeOf(e) !== 'cardio' ? `<div class="gc-rest">${esc('Rest')} ${esc(restText(restSec))}</div>` : ''
  const boxes = ticks ? `<div class="ticks">${'<i></i>'.repeat(Math.min(12, Math.max(1, e.sets || 1)))}</div>` : ''
  return (
    `<div class="gc"><div class="gc-in${pic ? '' : ' no-pic'}">` +
    (pic ? `<div class="gc-pic"><img src="${esc(pic)}" alt="" width="180" height="180"></div>` : '') +
    `<div class="gc-txt"><div class="gc-top"><span class="ex-num">${n}</span><div class="ex-n ${ex ? cls : ''}">${esc(name)}${part}</div></div>` +
    (en ? `<div class="ex-en">${esc(en)}</div>` : '') +
    `<div class="gc-s">${schemeHTML(schemeParts(e, unit, speedUnit))}</div>` +
    rest +
    (e.note ? `<div class="ex-note">${esc(e.note)}</div>` : '') +
    boxes +
    `</div></div></div>`
  )
}

// Cells two by two; an odd last one keeps its half of the row.
const gridRows = (cells: readonly string[]) => {
  const rows = []
  for (let i = 0; i < cells.length; i += 2)
    rows.push(`<div class="g-row">${cells[i]}${cells[i + 1] || '<div class="gc gc-empty"></div>'}</div>`)
  return rows
}

function routineGridHTML(
  r: Routine,
  unit: WeightUnit,
  {
    bare = false,
    speedUnit,
    ticks = false,
    lead = '',
    m,
    key,
    state,
    pictures,
  }: PrintRoutineOptions & { pictures: PrintPictures },
) {
  let n = 0
  const opts = { speedUnit, ticks, state, pictures }
  // Single exercises fill rows two at a time; a superset closes the row before it and gets its
  // own framed block, its members two to a row inside it, so the group still reads as one.
  const blocks = []
  let loose: string[] = []
  const flush = () => {
    gridRows(loose).forEach((row) => blocks.push(row))
    loose = []
  }
  for (const u of units(r.ex)) {
    if (u.length > 1) {
      flush()
      const cells = u.map((e) => cellHTML(e, ++n, unit, opts))
      blocks.push(`<div class="ss"><div class="ss-tag">${esc('Superset')}</div>${gridRows(cells).join('')}</div>`)
    } else if (u[0]) loose.push(cellHTML(u[0], ++n, unit, opts))
  }
  flush()
  const html = blocks.map((body, bi) => {
    const id = `${key}-${bi}`
    const head =
      bi === 0
        ? lead +
          (bare
            ? ''
            : `${m.h(id)}<div class="r-head"><h2>${esc(r.name)}</h2><span class="r-count">${esc(exCount(r.ex.length))}</span></div>`)
        : ''
    return `<div class="keep">${m.s(id)}${head}${body}${m.e(id)}</div>`
  })
  if (!html.length)
    html.push(
      `<div class="keep">${lead}${bare ? '' : `<div class="r-head"><h2>${esc(r.name)}</h2></div>`}<div class="none">${esc('No exercises yet.')}</div></div>`,
    )
  return `<section class="routine grid">${html.join('')}</section>`
}

const GRID_CSS = `
  .g-row { display: table; table-layout: fixed; width: 100%; border-collapse: collapse; }
  .gc { display: table-cell; width: 50%; vertical-align: top; padding: 7pt 0; border-bottom: 1px solid var(--rule-soft); }
  .gc:first-child { padding-inline-end: 9pt; }
  .gc + .gc { padding-inline-start: 9pt; border-inline-start: 1px solid var(--rule-soft); }
  .gc-empty { border-bottom: 0; }
  .gc-in { display: flex; align-items: flex-start; gap: 7pt; }
  .gc-pic { flex: none; width: 27mm; height: 27mm; border: 1px solid var(--rule); border-radius: 3pt; background: #fff; overflow: hidden; }
  /* Paper is never dark: no inversion or tint a dark theme might carry over. */
  .gc-pic img { display: block; width: 100%; height: 100%; object-fit: contain; filter: none !important; mix-blend-mode: normal; }
  .gc-txt { flex: 1 1 auto; min-width: 0; }
  .gc-top { display: flex; align-items: flex-start; gap: 5pt; }
  .gc-top .ex-num { flex: none; }
  .gc-s { margin-top: 3pt; color: var(--ink-2); font-weight: 500; }
  .gc-s .s-main { display: block; }
  .gc-s .s-x { display: block; font-size: 8pt; font-weight: 400; color: var(--muted); }
  .gc-s .sep { display: none; }
  .gc-rest { font-size: 8pt; color: var(--muted); }
  .gc .ticks { justify-content: flex-start; }
  .grid .ss { margin: 4pt 0; }
  .grid .ss .g-row:last-child .gc { border-bottom: 0; }
`

/**
 * Full self-contained HTML for the print/PDF view. With `routineId` it is that one routine on
 * its own page (#282) — the session you take to the gym, not the week around it — so the week
 * schedule is left out and the routine's name is the page title. `probe` is for the layout check
 * (lib/print-doc.js probeMarks), never set in the app.
 * `pictures` ({ [exercise id]: data URL }, lib/print-pictures.js loadPrintPictures) prints the
 * exercises as a grid with a picture each (#817); an exercise without one gets a text-only cell.
 * With no picture for any printed exercise the page is the plain list. The licence's credit line
 * is added only when a catalogue picture is on the page.
 */
export function planPrintHTML(
  S: AppState,
  owner: string,
  { routineId, probe = false, pictures = null }: PlanPrintOptions = {},
) {
  const m = probeMarks(probe)
  const unit = S.unit || 'kg'
  const speedUnit = speedUnitOf(S)
  const single = routineId ? (S.routines || []).find((r) => r.id === routineId) || null : null
  const routines = routineId ? (single ? [single] : []) : (S.routines || []).filter((r) => r.ex && r.ex.length)
  const pics: PrintPictures = {}
  if (pictures && typeof pictures === 'object') {
    for (const r of routines)
      for (const e of r.ex || []) {
        const picture = pictures[e.id]
        if (isPrintPicture(picture)) pics[e.id] = picture
      }
  }
  const grid = Object.keys(pics).length > 0
  const credit = grid && Object.keys(pics).some((id) => EXIDX[id] && !isCustomEx(EXIDX[id])) ? MEDIA_CREDIT : ''
  const lead = routineId ? '' : `<h3 class="sec-h">${esc('Routines')}</h3>`
  const one = (r: Routine, i: number) => {
    const o = { bare: !!single, speedUnit, ticks: !!single, lead: i === 0 ? lead : '', m, key: 'r' + i, state: S }
    return grid ? routineGridHTML(r, unit, { ...o, pictures: pics }) : routineHTML(r, unit, o)
  }
  const body = routines.length ? routines.map(one).join('') : `<p class="none">${esc('No routines yet.')}</p>`
  const title = single ? single.name : 'Weekly Training Plan'
  const facts = single ? [exCount(single.ex.length)] : [routineCount(routines.length)]
  return printShell({
    title,
    kicker: single ? 'Routine' : 'Training plan',
    facts,
    owner,
    date: todayISO(),
    body: (routineId ? '' : weekHTML(S, m)) + body,
    css: PLAN_CSS + (grid ? GRID_CSS : ''),
    credit,
  })
}

/**
 * Print the plan: the browser's print dialog (→ Save as PDF) (lib/print-doc.ts printDocument). `opts` is planPrintHTML's: `{ routineId }` prints
 * a single routine; `withPictures` loads the exercise pictures first (lib/print-pictures.js),
 * waiting at most a few seconds, and prints whatever made it in. `name` names the print job;
 * `beforePrint` runs once the page is ready, just before the dialog opens; returning false there
 * (the sheet was dismissed while the pictures loaded) prints nothing.
 */
export async function printPlan(
  S: AppState,
  owner: string,
  {
    withPictures = false,
    name,
    beforePrint,
    loadPictures = loadPrintPictures,
    ...opts
  }: Omit<PlanPrintOptions, 'pictures'> & {
    withPictures?: boolean
    name?: string
    beforePrint?: () => boolean | void
    loadPictures?: typeof loadPrintPictures
  } = {},
) {
  let pictures: PrintPictures | null = null
  if (withPictures) {
    try {
      pictures = await loadPictures(S, { routineId: opts.routineId })
    } catch {
      pictures = null
    }
  }
  const job =
    name ||
    (opts.routineId
      ? (S.routines || []).find((r) => r.id === opts.routineId)?.name || 'Routine'
      : 'Weekly Training Plan')
  const html = planPrintHTML(S, owner, { ...opts, pictures })
  if (beforePrint && beforePrint() === false) return
  return printDocument(html, job)
}
