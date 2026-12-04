// A session described rather than tapped through ("dumbbell curls, 12 kg, 12/12/10") turned into
// the workout the app would have saved had it been logged in the app. Written for the MCP
// server's log_workout tool, which hands it a structured description an LLM read out of what the
// user said, and kept here, pure and beside its test, because it decides what lands in the history.
//
// It follows the finish sheet (sheets.ts finishWorkout) step for step: one
// session someone just did is the app's own kind of workout, so a session logged for today gets
// its PR badges and moves the confirmed weights the way Finish does, and one logged into the past
// is a backfill — badges held against the history around it (rebuildPrHistory), confirmed weights
// left alone. A common name resolves to the catalogue's default
// variant (lib/exercise-match.ts) ("shoulder press" is the barbell one), and the reply says which; what it does not do is
// pick between names the catalogue spells alike or invent an exercise: those come back as a
// problem to put to the user instead of a workout filed under the wrong lift.
import { EXIDX, canonicalExId, betterWeight, beatsWeight, isCardio } from './exercises.ts'
import { exerciseCandidates, stableId, bpFromName } from './exercise-match.ts'
import { bestWeightFor, bestWeightForEntry, workoutVolume, EFFORT } from './history.ts'
import { buildCompletedWorkout } from './finish-workout.ts'
import { withMeaning, entryDbLoad } from './dumbbells.ts'
import { isWarmupRow } from './workout-model.ts'
import { insertChronological, backfillStart } from './backfill.ts'
import { rebuildPrHistory } from './workout-date.ts'
import { stampWorkout } from './sync-merge.ts'
import { exerciseMuscleSnapshot } from './muscles.ts'
import { fromSpeed, speedUnitOf, KMH_PER_MPH } from './speed.ts'
import { clampIncline, inclineFits } from './incline.ts'
import type { AppState, BuiltEntry, CustomExercise, EntryTarget, Exercise, SetRow, Workout } from './domain-types.ts'

/** One described set (validated here: any field may be missing or of the wrong kind). */
interface LogSetInput {
  reps?: unknown
  seconds?: unknown
  weight?: unknown
  warmup?: unknown
  failure?: unknown
  rir?: unknown
  rpe?: unknown
  minutes?: unknown
  speed?: unknown
  distance?: unknown
  incline?: unknown
}
interface LogExerciseInput {
  exercise?: unknown
  createCustom?: unknown
  bodyPart?: unknown
  note?: unknown
  sets?: LogSetInput[]
}
/** A session described in words, as the MCP's log_workout hands it over (see buildLoggedWorkout). */
export interface LogInput {
  date?: unknown
  start?: unknown
  durationMin?: unknown
  name?: unknown
  note?: unknown
  unit?: unknown
  speedUnit?: unknown
  exercises?: LogExerciseInput[]
}
export interface LogCandidate {
  id: string
  name: string
  equipment?: string | null
  bodyPart?: string | null
}
interface LogProblem {
  field: string
  problem: string
  exercise?: unknown
  candidates?: LogCandidate[]
}
interface ResolvedExercise {
  input: unknown
  id: string
  name: string
  mode: 'cardio' | 'time' | 'reps'
  weightMeans?: string
  created?: true
}
/** The workout a description stands for, built and not yet filed. */
export interface BuiltLog {
  workout: Omit<Workout, 'entries'> & { id: string; d: string; start: number; end: number; entries: BuiltEntry[] }
  past: boolean
  customEx: CustomExercise[]
  resolved: ResolvedExercise[]
}
type ExerciseHit =
  | { id: string; name: string; custom?: true; created?: true; problem?: undefined; candidates?: undefined }
  | {
      problem: string
      candidates?: LogCandidate[]
      id?: undefined
      name?: undefined
      custom?: undefined
      created?: undefined
    }

const LB_TO_KG = 0.45359237
// Nobody lifts 2 t or does 1,000 reps.
export const LOG_LIMITS = {
  maxKg: 2000,
  maxReps: 1000,
  maxSec: 6 * 3600,
  maxSets: 50,
  maxExercises: 40,
  maxDurationMin: 24 * 60,
  maxCardioMin: 360,
  maxKmh: 60,
  maxIncline: 40,
}
export const BODY_PARTS = [
  'back',
  'cardio',
  'chest',
  'lower arms',
  'lower legs',
  'neck',
  'shoulders',
  'upper arms',
  'upper legs',
  'waist',
]

// The least a "just did" squeezed in after today's last session lasts.
const MIN_ROOM_MS = 5 * 60000
const ISO = /^\d{4}-\d{2}-\d{2}$/
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/
const localIso = (t: number | Date) => {
  const d = new Date(t)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}
const nameKey = (n: unknown) =>
  String(n || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
// Enough to tell candidates apart when the user is asked: the catalogue spells some names twice.
const candidateOf = (id: string, ex: Exercise): LogCandidate => ({
  id,
  name: ex.n,
  equipment: ex.eq || null,
  bodyPart: ex.bp || null,
})
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/**
 * The exercise a reference names: a catalogue id (a drawing alias filed under its canonical id,
 * as the importer does), one of the profile's own exercises by id or by name, else a catalogue
 * name that means exactly one entry. Anything else is a problem with the candidates to choose from.
 */
export function resolveExercise(S: Pick<AppState, 'customEx'>, ref: unknown): ExerciseHit {
  const text = String(ref ?? '').trim()
  if (!text) return { problem: 'no exercise named' }
  const customs = (S.customEx || []).filter((c) => c && c.id)
  const own = customs.find((c) => c.id === text)
  if (own) return { id: own.id, name: own.n, custom: true }
  // Own keys only: `constructor` or `__proto__` is on every object and names no exercise.
  const canon = canonicalExId(text)
  const canonEx = EXIDX[canon]
  if (Object.hasOwn(EXIDX, text) && Object.hasOwn(EXIDX, canon) && canonEx) return { id: canon, name: canonEx.n }
  const named = customs.filter((c) => nameKey(c.n) === nameKey(text))
  const one = named[0]
  if (named.length === 1 && one) return { id: one.id, name: one.n, custom: true }
  if (named.length > 1) {
    return {
      problem: 'several of your own exercises have this name; pass one id',
      candidates: named.map((c) => ({ id: c.id, name: c.n })),
    }
  }
  const { id, candidates, kind } = exerciseCandidates(text)
  const hit = id ? EXIDX[id] : undefined
  if (id && hit) return { id, name: hit.n }
  return {
    problem:
      kind === 'none' || !candidates.length
        ? 'no exercise in the library matches' + (candidates.length ? '; these only share a word with it' : '')
        : 'more than one exercise matches; pass one id',
    candidates: candidates.flatMap((c) => {
      const ex = EXIDX[c]
      return ex ? [candidateOf(c, ex)] : []
    }),
  }
}

type ToProfile = { toKg: (w: number) => number; convert: (w: number) => number }

// One described set as the row the app stores, or a reason it cannot be one. `mode` is the
// exercise's: reps and seconds are two different exercises' worth of meaning, never one row.
function rowOf(set: LogSetInput, mode: 'time' | 'reps', toProfile: ToProfile): { row?: SetRow; problem?: string } {
  const reps = num(set.reps),
    secs = num(set.seconds),
    weight = set.weight == null ? 0 : num(set.weight)
  if (weight == null || weight < 0) return { problem: 'weight must be a number of 0 or more' }
  const kg = toProfile.toKg(weight)
  if (kg > LOG_LIMITS.maxKg) return { problem: `weight over ${LOG_LIMITS.maxKg} kg` }
  // The caller checked the reps or seconds before (a whole number in range).
  const row: SetRow =
    mode === 'time'
      ? { sec: secs ?? undefined, w: toProfile.convert(weight), done: true }
      : { w: toProfile.convert(weight), r: reps ?? undefined, done: true }
  if (set.warmup === true) row.phase = 'warmup'
  if (set.failure === true) {
    if (set.warmup === true) return { problem: 'a warm-up set is not taken to failure' }
    row.failure = true
  }
  if (set.rir != null || set.rpe != null) {
    if (mode === 'time') return { problem: 'effort (RIR/RPE) is logged on rep sets only' }
    if (set.rir != null && set.rpe != null) return { problem: 'give RIR or RPE, not both' }
    const kind: 'rir' | 'rpe' = set.rir != null ? 'rir' : 'rpe'
    const v = num(set[kind]),
      e = EFFORT[kind]
    if (v == null || v < e.min || v > e.max) return { problem: `${e.hd} must be between ${e.min} and ${e.max}` }
    row[kind] = v
  }
  return { row }
}

// A cardio exercise's described sets as the rows the app stores: { min, speed (km/h), km?, incline?,
// rpe?, done }, as a cardio set finished on the phone. Minutes are whole, as the app's stepper is;
// a distance stands in for the speed (and is kept, lib/distance.js); no weight, reps or RIR.
function cardioRows(
  sets: LogSetInput[],
  at: string,
  ex: Exercise | undefined,
  speedUnit: string,
  problems: LogProblem[],
): SetRow[] | null {
  const rows: SetRow[] = []
  const before = problems.length
  const distUnit = speedUnit === 'mph' ? 'mi' : 'km'
  sets.forEach((s, j) => {
    const where = `${at}.sets[${j}]`
    for (const k of ['reps', 'seconds', 'weight', 'rir'] as const)
      if (s?.[k] != null) {
        problems.push({ field: where, problem: `a cardio set is minutes (and speed or distance), not ${k}` })
        return
      }
    if (s?.warmup === true || s?.failure === true) {
      problems.push({ field: where, problem: 'a cardio set is not a warm-up or taken to failure' })
      return
    }
    const min = num(s?.minutes)
    if (min == null || !Number.isInteger(min) || min < 1 || min > LOG_LIMITS.maxCardioMin) {
      problems.push({ field: where + '.minutes', problem: `whole minutes, 1–${LOG_LIMITS.maxCardioMin}` })
      return
    }
    if (s.speed != null && s.distance != null) {
      problems.push({ field: where, problem: 'give the speed or the distance, not both' })
      return
    }
    const row: SetRow & { speed: number } = { min, speed: 0, done: true }
    if (s.speed != null) {
      const v = num(s.speed)
      if (v == null || v < 0) {
        problems.push({ field: where + '.speed', problem: 'must be 0 or more' })
        return
      }
      row.speed = fromSpeed(v, speedUnit)
    } else if (s.distance != null) {
      const d = num(s.distance)
      if (d == null || d <= 0) {
        problems.push({ field: where + '.distance', problem: 'must be more than 0' })
        return
      }
      const km = distUnit === 'mi' ? d * KMH_PER_MPH : d
      row.km = Math.round(km * 10000) / 10000
      row.speed = Math.round((km / (min / 60)) * 100) / 100
    }
    if (row.speed > LOG_LIMITS.maxKmh) {
      problems.push({
        field: where,
        problem: `over ${LOG_LIMITS.maxKmh} km/h: check the unit (speed_unit) or the minutes`,
      })
      return
    }
    if (s.incline != null) {
      if (!inclineFits(ex)) {
        problems.push({ field: where + '.incline', problem: 'this exercise has no incline (a bike or a rower)' })
        return
      }
      const g = clampIncline(s.incline)
      const given = num(s.incline)
      if (g == null || (given != null && given < 0) || (given ?? 0) > LOG_LIMITS.maxIncline) {
        problems.push({ field: where + '.incline', problem: `percent, 0–${LOG_LIMITS.maxIncline}` })
        return
      }
      if (g > 0) row.incline = g
    }
    if (s.rpe != null) {
      const v = num(s.rpe),
        e = EFFORT.rpe
      if (v == null || v < e.min || v > e.max) {
        problems.push({ field: where + '.rpe', problem: `RPE must be between ${e.min} and ${e.max}` })
        return
      }
      row.rpe = v
    }
    rows.push(row)
  })
  return problems.length > before ? null : rows
}

/**
 * Build the workout a description stands for, against profile `S`, without touching it.
 *
 * `input`: { date: 'YYYY-MM-DD', start?: 'HH:MM', durationMin?, name?, note?, unit?: 'kg'|'lb',
 *   exercises: [{ exercise, createCustom?, bodyPart?, note?,
 *     sets: [{ reps? | seconds?, weight?, warmup?, failure?, rir? | rpe? }] }] }
 *
 * Returns { workout, past, customEx, resolved } or { problems }: every problem in the whole
 * description at once, so one round trip to the user settles them all.
 *
 * `unit` is what a description without its own unit is read in, and `meanings` what each
 * dumbbell weight means (exercise id → 'as' | 'each' | 'total'). The caller fixes both once per
 * request, from the profile as it first read it: another device switching kg ↔ lb, or a
 * dumbbell default from each to total, between two attempts must not change what the same 20 is.
 */
interface BuildOptions {
  now?: number
  unit?: string | null
  meanings?: Record<string, string> | null
}
export function buildLoggedWorkout(
  S: AppState,
  input?: LogInput | null | undefined,
  { now = Date.now(), unit: fallbackUnit, meanings }: BuildOptions = {},
):
  | (BuiltLog & { problems?: undefined })
  | { problems: LogProblem[]; workout?: undefined; customEx?: undefined; past?: undefined; resolved?: undefined } {
  const problems: LogProblem[] = []
  const today = localIso(now)
  const date = input?.date
  if (typeof date !== 'string' || !ISO.test(date) || localIso(new Date(date + 'T12:00:00')) !== date) {
    problems.push({ field: 'date', problem: 'must be a real YYYY-MM-DD date' })
  } else if (date > today) problems.push({ field: 'date', problem: 'is in the future' })
  if (input?.start != null && !HHMM.test(String(input.start)))
    problems.push({ field: 'start', problem: 'must be HH:MM (24 h)' })
  const durIn = input?.durationMin
  const dur = num(durIn)
  if (durIn != null && !(dur != null && dur > 0 && dur <= LOG_LIMITS.maxDurationMin))
    problems.push({ field: 'durationMin', problem: `must be 1–${LOG_LIMITS.maxDurationMin} minutes` })
  const profileUnit = S.unit === 'lb' ? 'lb' : 'kg'
  const unit =
    input?.unit == null ? (fallbackUnit === 'lb' || fallbackUnit === 'kg' ? fallbackUnit : profileUnit) : input.unit
  if (unit !== 'kg' && unit !== 'lb') problems.push({ field: 'unit', problem: "must be 'kg' or 'lb'" })
  // Cardio speeds and distances: in the unit given, else the profile's speed unit; stored in km/h and km.
  const speedUnit = input?.speedUnit == null ? speedUnitOf(S) : String(input.speedUnit)
  if (speedUnit !== 'kmh' && speedUnit !== 'mph')
    problems.push({ field: 'speedUnit', problem: "must be 'kmh' or 'mph'" })
  const toProfile: ToProfile = {
    toKg: (w) => (unit === 'lb' ? w * LB_TO_KG : w),
    // Converted only when the description is in the other unit, to the tenth the importer keeps.
    convert: (w) => (unit === profileUnit ? w : Math.round((unit === 'lb' ? w * LB_TO_KG : w / LB_TO_KG) * 10) / 10),
  }
  const exercises = Array.isArray(input?.exercises) ? input.exercises : []
  if (!exercises.length) problems.push({ field: 'exercises', problem: 'at least one exercise' })
  if (exercises.length > LOG_LIMITS.maxExercises)
    problems.push({ field: 'exercises', problem: `at most ${LOG_LIMITS.maxExercises}` })

  const customEx: CustomExercise[] = []
  const resolved: ResolvedExercise[] = []
  const entries: BuiltEntry[] = []
  exercises.slice(0, LOG_LIMITS.maxExercises).forEach((ex, i) => {
    const at = `exercises[${i}]`
    let hit = resolveExercise({ ...S, customEx: [...(S.customEx || []), ...customEx] }, ex?.exercise)
    if (hit.problem && ex?.createCustom === true && String(ex?.exercise ?? '').trim()) {
      const name = String(ex.exercise).trim().slice(0, 80)
      const bpIn = ex.bodyPart ?? bpFromName(name)
      const bp = typeof bpIn === 'string' && BODY_PARTS.includes(bpIn) ? bpIn : null
      if (!bp) {
        problems.push({
          field: at + '.bodyPart',
          problem: `needed for a new exercise: one of ${BODY_PARTS.join(', ')}`,
        })
        return
      }
      // From the name: the same name logged twice before a sync is one exercise.
      const c: CustomExercise = {
        id: stableId('mc', nameKey(name)),
        n: name,
        custom: true,
        eq: 'custom',
        tg: '',
        desc: '',
        bp,
      }
      customEx.push(c)
      hit = { id: c.id, name: c.n, custom: true, created: true }
    }
    if (hit.problem != null) {
      problems.push({
        field: at + '.exercise',
        exercise: ex?.exercise ?? null,
        problem: hit.problem,
        ...(hit.candidates ? { candidates: hit.candidates } : {}),
      })
      return
    }
    const sets: LogSetInput[] = Array.isArray(ex.sets) ? ex.sets : []
    if (!sets.length || sets.length > LOG_LIMITS.maxSets) {
      problems.push({ field: at + '.sets', problem: `1–${LOG_LIMITS.maxSets} sets` })
      return
    }
    const own = [...(S.customEx || []), ...customEx].find((c) => c?.id === hit.id)
    if (isCardio(hit.id) || own?.bp === 'cardio') {
      const rows = cardioRows(sets, at, own || EXIDX[hit.id], speedUnit, problems)
      if (!rows) return
      const note = String(ex.note ?? '')
        .trim()
        .slice(0, 280)
      entries.push({ id: hit.id, sets: rows, target: { id: hit.id, mode: 'cardio' }, ...(note ? { note } : {}) })
      resolved.push({
        input: ex.exercise,
        id: hit.id,
        name: hit.name,
        mode: 'cardio',
        ...(hit.created ? { created: true } : {}),
      })
      return
    }
    if (sets.some((st) => st?.minutes != null || st?.speed != null || st?.distance != null || st?.incline != null)) {
      problems.push({
        field: at + '.sets',
        problem: 'minutes, speed, distance and incline are for cardio exercises; this one takes reps or seconds',
      })
      return
    }
    const timed = sets.some((s) => s?.seconds != null),
      counted = sets.some((s) => s?.reps != null)
    if (timed && counted) {
      problems.push({ field: at + '.sets', problem: 'every set is reps or every set is seconds, not a mix' })
      return
    }
    const mode = timed ? 'time' : 'reps'
    const rows: SetRow[] = []
    sets.forEach((s, j) => {
      const where = `${at}.sets[${j}]`
      const v = mode === 'time' ? num(s?.seconds) : num(s?.reps)
      const ok =
        v != null &&
        (mode === 'time' ? v >= 1 && v <= LOG_LIMITS.maxSec : Number.isInteger(v) && v >= 1 && v <= LOG_LIMITS.maxReps)
      if (!ok) {
        problems.push({
          field: where,
          problem:
            mode === 'time'
              ? `seconds must be 1–${LOG_LIMITS.maxSec}`
              : `reps must be a whole number 1–${LOG_LIMITS.maxReps}`,
        })
        return
      }
      const { row, problem } = rowOf(s, mode, toProfile)
      if (problem) problems.push({ field: where, problem })
      else if (row) rows.push(mode === 'time' ? { ...row, sec: Math.round(v) } : row)
    })
    // The meaning of a dumbbell weight is stamped the way a freestyle entry gets it (sheets.ts
    // swapActiveWorkoutExercise): the exercise's own default, so "20 each" stays 20 each.
    const cfg: EntryTarget = mode === 'time' ? { id: hit.id, mode: 'time' } : { id: hit.id }
    const fixed = meanings && Object.hasOwn(meanings, hit.id) ? meanings[hit.id] : null
    const target: EntryTarget =
      fixed === 'each' || fixed === 'total'
        ? { ...cfg, dbLoad: fixed }
        : fixed === 'as'
          ? cfg
          : withMeaning(S, cfg, hit.id)
    const note = String(ex.note ?? '')
      .trim()
      .slice(0, 280)
    entries.push({ id: hit.id, sets: rows, target, ...(note ? { note } : {}) })
    resolved.push({
      input: ex.exercise,
      id: hit.id,
      name: hit.name,
      mode,
      ...(target.dbLoad ? { weightMeans: target.dbLoad } : {}),
      ...(hit.created ? { created: true } : {}),
    })
  })
  if (problems.length) return { problems }
  // Checked above (no problems): a real date, an HH:MM start when one was given.
  const day = String(date)
  const startIn = input?.start != null ? String(input.start) : null

  const past = day < today
  // The minutes of cardio and holds are logged facts: a length nobody gave covers them, and a
  // length or start someone gave has to hold them.
  const timedMin = entries.reduce(
    (m, e) => m + e.sets.reduce((a, r) => a + (Number(r.min) || 0) + (Number(r.sec) || 0) / 60, 0),
    0,
  )
  if (dur != null && dur < timedMin)
    return {
      problems: [
        {
          field: 'durationMin',
          problem: `the timed work alone is ${Math.ceil(timedMin)} minutes, longer than the session`,
        },
      ],
    }
  const fallMin = Math.max(60, Math.ceil(timedMin))
  // A length nobody gave is the backfill's hour (backfill.ts), as when a session is logged in the
  // app. Into the past without a start: the backfill's 18:00. Today without one it is "just did":
  // it ended now. A length the caller gave is kept as given; the hour that stands in for a missing
  // one is only as long as fits after today's last session (and after midnight), so a "just did"
  // lands after the session just logged in the app rather than overlapping it.
  let start: number, end: number
  if (startIn != null) {
    start = new Date(`${day}T${startIn}:00`).getTime()
    end = start + (dur ?? fallMin) * 60000
    if (dur == null && !past) end = Math.max(start, Math.min(end, now))
  } else if (past) {
    start = backfillStart(day)
    end = start + (dur ?? fallMin) * 60000
  } else {
    end = now
    const midnight = new Date(day + 'T00:00:00').getTime()
    if (dur != null) {
      start = end - dur * 60000
      if (start < midnight)
        return {
          problems: [
            {
              field: 'durationMin',
              problem: 'a session that long ending now began yesterday: give the date and start it began on',
            },
          ],
        }
    } else {
      const lastEnd = Math.max(
        0,
        ...(S.workouts || []).filter((w) => w?.d === day).map((w) => Number(w.end) || Number(w.start) || 0),
      )
      start = Math.max(end - fallMin * 60000, Math.min(lastEnd, end - Math.ceil(timedMin) * 60000), midnight)
      // Too little room after it — a session on file that ended moments ago, or ends after now
      // (another device's clock ahead) — would make a session of seconds, read back as "0 min":
      // the floor instead, overlapping the last minutes of the one before as the app's backfill
      // allows, and still starting after it began, so it is filed after it as a live finish.
      // (One that starts later still is jumped, and the chronological rule below handles that.)
      if (end - start < MIN_ROOM_MS) start = Math.max(end - MIN_ROOM_MS, midnight)
    }
  }
  if (start > now) return { problems: [{ field: 'start', problem: 'is later than now' }] }
  // As the app's own backfill refuses one (sheets.ts endsInFuture): a finished session that has
  // not finished yet would count its whole length into the stats now.
  if (end > now) return { problems: [{ field: 'durationMin', problem: 'the session would end later than now' }] }

  const name =
    String(input?.name ?? '')
      .trim()
      .slice(0, 80) || 'Workout'
  const note = String(input?.note ?? '')
    .trim()
    .slice(0, 500)
  // The id is the description's, not the clock's: the same call made again — its answer lost to a
  // timeout, a client retrying — names the same workout, and appendLoggedWorkout keeps one.
  // Only what the caller sent goes in, never the start filled in from `now` or a converted weight.
  const id = stableId(
    'mw',
    JSON.stringify([
      day,
      input?.start ?? null,
      durIn ?? null,
      input?.name ?? null,
      input?.note ?? null,
      input?.unit ?? null,
      exercises.map((ex) => [
        ex.exercise,
        ex.createCustom === true,
        ex.note ?? null,
        (ex.sets || []).map((s) => {
          const row = [
            s.reps ?? null,
            s.seconds ?? null,
            s.weight ?? null,
            s.warmup === true,
            s.failure === true,
            s.rir ?? null,
            s.rpe ?? null,
          ]
          // Cardio's fields join only when there are any: every lifting description keeps the id it
          // always had, so a retry across versions still finds its workout.
          const cardio = [s.minutes, s.speed, s.distance, s.incline]
          return cardio.some((v) => v != null)
            ? [...row, ...cardio.map((v) => v ?? null), input?.speedUnit ?? null]
            : row
        }),
      ]),
    ]),
  )
  // A custom exercise's muscles go with the entry, as Finish writes them: a device that deletes
  // the exercise without ever having seen this workout would otherwise leave its sets crediting
  // no muscle at all.
  const customs = [...(S.customEx || []), ...customEx]
  const workout = buildCompletedWorkout(
    { id, d: day, start, name, bw: null, routineIds: [], note, entries },
    {
      end,
      prs: [],
      snapshotFor: (e: { id?: string }) => {
        const c = customs.find((x) => x?.id === e.id)
        return c ? exerciseMuscleSnapshot(c) : null
      },
    },
  )
  // finish-workout's whitelist keeps `target`, which a timed hold and a dumbbell meaning need to
  // read back; volume as Finish stores it (warm-ups out, "each" counted per bell).
  workout.vol = workoutVolume(workout)
  return { workout, past, customEx, resolved }
}

const sameEntries = (a: readonly { id?: string; sets?: unknown }[] | undefined, b: typeof a) =>
  JSON.stringify((a || []).map((e) => [e.id, e.sets])) === JSON.stringify((b || []).map((e) => [e.id, e.sets]))

/**
 * The workout already in `S` this one repeats: the same request (its id) first, else the same day
 * with the same sets. `sameRequest` tells the two apart: a repeated request is never filed again,
 * the same sets are when the caller says it was a second session.
 */
export function findDuplicate(
  S: Pick<AppState, 'workouts'>,
  workout: Pick<Workout, 'id' | 'd' | 'entries'>,
): { workout: Workout; sameRequest: boolean } | null {
  const list = (S.workouts || []).filter(Boolean)
  const own = list.find((w) => w.id === workout.id)
  if (own) return { workout: own, sameRequest: true }
  const same = list.find((w) => w.d === workout.d && sameEntries(w.entries, workout.entries))
  return same ? { workout: same, sameRequest: false } : null
}

/**
 * File a built workout into `S` (mutated): its new custom exercises, the workout in day order,
 * and — as Finish does — its PR badges and confirmed weights for a session logged today, or for one
 * logged into the past its badges against the history around it and no confirmed weight moved.
 * `allowDuplicate` files a session identical to one already there (two real 3×10s on one day).
 */
export function appendLoggedWorkout(
  S: AppState,
  built: Pick<BuiltLog, 'workout' | 'past'> & { customEx?: CustomExercise[] },
  { now = Date.now(), allowDuplicate = false }: { now?: number; allowDuplicate?: boolean } = {},
): { added: true; workout: Workout } | { added: false; reason: 'duplicate'; workout: Workout } {
  const dup = findDuplicate(S, built.workout)
  // A second session with the same sets has its own id already (its start or name differs, and
  // both are in the id), so a retry of it is caught by that id like any other.
  if (dup && (dup.sameRequest || !allowDuplicate)) return { added: false, reason: 'duplicate', workout: dup.workout }
  const w: BuiltLog['workout'] = JSON.parse(JSON.stringify(built.workout))
  S.customEx = Array.isArray(S.customEx) ? S.customEx : []
  const known = new Set(S.customEx.map((c) => c?.id))
  for (const c of built.customEx || [])
    if (!known.has(c.id) && w.entries.some((e) => e.id === c.id)) S.customEx.push({ ...c })
  S.workouts = Array.isArray(S.workouts) ? S.workouts : []
  // Filed before a session already logged — an earlier day, or this morning when tonight's is
  // already in — it is a backfill: a badge it leads with, and one it falsifies on a later session
  // taken away, which the live-finish rule below would leave standing.
  const workouts = S.workouts
  const later = workouts.some(
    (x) => x && x.d != null && (x.d > w.d || (x.d === w.d && (Number(x.start) || 0) > w.start)),
  )
  if (built.past || later) {
    stampWorkout(w, now)
    const touched = [...new Set(w.entries.map((e) => e.id))]
    S.workouts = rebuildPrHistory(insertChronological(workouts, w), touched, w)
  } else {
    const prs: string[] = (w.prs = [])
    w.entries.forEach((e) => {
      const loads = e.sets
        .filter((s) => s.done && !isWarmupRow(s))
        .map((s) => s.w)
        .filter((x): x is number => x != null && x > 0)
      const mx = loads.length ? loads.reduce((a, b) => betterWeight(e.id, a, b)) : 0
      if (beatsWeight(e.id, mx, bestWeightFor(S, e.id, entryDbLoad(e)))) prs.push(e.id)
    })
    const exWeights = (S.exWeights = S.exWeights && typeof S.exWeights === 'object' ? S.exWeights : {})
    w.entries.forEach((e) => {
      const mx = bestWeightForEntry(e)
      if (mx > 0 && beatsWeight(e.id, mx, exWeights[e.id]?.w || 0)) exWeights[e.id] = { w: mx, d: w.d }
    })
    S.workouts = insertChronological(workouts, w)
  }
  // What a device's own save stamps (useStore persist): a copy restored without its sync marker
  // compares this, and must not take the server's document for older than its own.
  S._ts = Math.max(now, (Number(S._ts) || 0) + 1)
  return { added: true, workout: S.workouts.find((x) => x.id === w.id) || w }
}
