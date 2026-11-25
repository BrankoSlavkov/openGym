// A routine described rather than built in the editor ("squat 3 × 8 at 60 kg, plank 3 × 45 s,
// Mondays and Thursdays"), for the MCP server's create_routine, update_routine and delete_routine
// tools. Pure and beside its test, like log-workout.ts, because it decides what lands in the plan.
//
// It builds what the routine editor would have built: an exercise starts the way picking it in the
// editor starts it (pickedExerciseConfig: the profile's own defaults, a hold as a hold, per side
// for a one-arm lift), and only what the description says is set on top. An edit keeps everything
// a slot already had that the description does not mention (rest, warm-ups, progression, notes),
// slot by slot, and a routine's place on the weekdays is changed only when weekdays are given.
// Names resolve like log_workout's (resolveExercise): a name the library spells twice, or one it
// does not have, comes back as a problem with candidates instead of a guess.
import { resolveExercise } from './log-workout.ts'
import type { LogCandidate } from './log-workout.ts'
import type { AppState, Routine, RoutineSlot, WeightUnit } from './domain-types.ts'

interface DescribedSlot {
  exercise?: unknown
  seconds?: unknown
  reps?: unknown
  sets?: unknown
  rest_sec?: unknown
  weight?: unknown
  note?: unknown
}

interface DescribedRoutine {
  name?: unknown
  unit?: unknown
  exercises?: unknown
  add_exercises?: unknown
  weekdays?: unknown
}

type RoutineProblem = { field: string; problem: string; input?: unknown; candidates?: LogCandidate[] }
type DaysResult = { problem: string; days?: undefined } | { days: number[] | null; problem?: undefined }
type RoutineResult = { routine: Routine; problems?: undefined } | { problems: RoutineProblem[]; routine?: undefined }
const idsOf = (value?: string | string[] | undefined): string[] => Array.isArray(value) ? value : value == null ? [] : [value]
import { pickedExerciseConfig, cleanupSg } from './history.ts'
import { deleteRoutine } from './routines.ts'
import { isCardio } from './exercises.ts'

const LB_TO_KG = 0.45359237
export const ROUTINE_LIMITS = {
  maxExercises: 40,
  maxSets: 20,
  maxReps: 100,
  maxSec: 3600,
  maxRestSec: 900,
  maxKg: 2000,
  maxName: 80,
  maxNote: 280,
}
// JS getDay() order, the state's own (S.week is keyed 0 Sunday … 6 Saturday).
export const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const clean = (v: unknown, n: number) =>
  typeof v === 'string'
    ? v
        // oxlint-disable-next-line no-control-regex -- Control characters must be matched explicitly when sanitizing imported text.
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .trim()
        .slice(0, n)
    : ''

/** The weekday indexes a description names ('monday' or 1), or a problem. */
export function weekdaysOf(list: unknown): DaysResult {
  if (!Array.isArray(list)) return { problem: 'weekdays must be a list' }
  const out = new Set<number>()
  for (const d of list) {
    const i = typeof d === 'number' ? d : WEEKDAYS.indexOf(String(d).toLowerCase().trim())
    if (!Number.isInteger(i) || i < 0 || i > 6) return { problem: `not a weekday: ${JSON.stringify(d)}` }
    out.add(i)
  }
  return { days: [...out].sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)) }
}

// One described exercise as a slot. `base` is the slot it edits (its settings stay), else a fresh
// pick. Weight is in `unit` and stored in the profile's.
function slotOf(S: AppState, ex: DescribedSlot | null | undefined, base: RoutineSlot | null | undefined, unit: WeightUnit, at: string, problems: RoutineProblem[]): RoutineSlot | null {
  const want = ex?.exercise
  let id: string
  if (base && (want == null || want === base.id)) id = base.id
  else {
    const hit = resolveExercise(S, want)
    if (hit.id === undefined) {
      problems.push({
        field: at + '.exercise',
        input: want ?? null,
        problem: hit.problem,
        ...(hit.candidates ? { candidates: hit.candidates } : {}),
      })
      return null
    }
    id = hit.id
  }
  const timed = ex?.seconds != null
  if (timed && ex?.reps != null) {
    problems.push({ field: at, problem: 'give reps or seconds, not both' })
    return null
  }
  if (isCardio(id) && (ex?.reps != null || timed)) {
    problems.push({
      field: at,
      problem: 'a cardio exercise is planned in minutes in the app; leave reps and seconds out',
    })
    return null
  }
  const slot: RoutineSlot =
    base && base.id === id
      ? { ...base }
      : { ...pickedExerciseConfig(id, timed ? 'time' : undefined, S), id }
  if (timed && slot.mode !== 'time') {
    slot.mode = 'time'
    delete slot.reps
    delete slot.repsMin
  }
  if (ex?.reps != null && slot.mode === 'time') {
    slot.mode = 'reps'
    delete slot.sec
  }
  const check = (k: string, v: unknown, lo: number, hi: number) => {
    if (v == null) return undefined
    const n = num(v)
    if (n == null || n < lo || n > hi) {
      problems.push({ field: `${at}.${k}`, problem: `must be ${lo} to ${hi}` })
      return undefined
    }
    return n
  }
  const sets = check('sets', ex?.sets, 1, ROUTINE_LIMITS.maxSets)
  if (sets != null) slot.sets = Math.round(sets)
  const reps = check('reps', ex?.reps, 1, ROUTINE_LIMITS.maxReps)
  if (reps != null) {
    slot.reps = Math.round(reps)
    if (slot.repsMin != null && slot.repsMin >= slot.reps) delete slot.repsMin
  }
  const sec = check('seconds', ex?.seconds, 1, ROUTINE_LIMITS.maxSec)
  if (sec != null) slot.sec = Math.round(sec)
  const rest = check('rest_sec', ex?.rest_sec, 0, ROUTINE_LIMITS.maxRestSec)
  if (rest != null) {
    if (rest > 0) slot.restSec = Math.round(rest)
    else delete slot.restSec
  }
  if (ex?.weight != null) {
    const w = num(ex.weight)
    const kg = w == null ? null : unit === 'lb' ? w * LB_TO_KG : w
    if (w == null || w < 0 || kg == null || kg > ROUTINE_LIMITS.maxKg)
      problems.push({ field: `${at}.weight`, problem: `must be 0 to ${ROUTINE_LIMITS.maxKg} kg` })
    else {
      const profileUnit = S.unit === 'lb' ? 'lb' : 'kg'
      slot.weight = unit === profileUnit ? w : Math.round((unit === 'lb' ? w * LB_TO_KG : w / LB_TO_KG) * 10) / 10
    }
  }
  if (ex?.note != null) {
    const n = clean(ex.note, ROUTINE_LIMITS.maxNote)
    if (n) slot.note = n
    else delete slot.note
  }
  return slot
}

// The slots a list of described exercises stands for. With `old` (an edit), each exercise named
// again takes the next unused slot of that exercise, so repeated slots keep their own settings.
function slotsOf(S: AppState, list: unknown, old: readonly RoutineSlot[] | null, unit: WeightUnit, field: string, problems: RoutineProblem[]): RoutineSlot[] {
  if (!Array.isArray(list) || !list.length) {
    problems.push({ field, problem: 'at least one exercise' })
    return []
  }
  if (list.length > ROUTINE_LIMITS.maxExercises) {
    problems.push({ field, problem: `at most ${ROUTINE_LIMITS.maxExercises}` })
    return []
  }
  const used = new Set<number>()
  const descriptions: unknown[] = list
  return descriptions
    .map((value, i) => {
      const ex: DescribedSlot | undefined = value && typeof value === 'object' ? value : undefined
      let base: RoutineSlot | null | undefined = null
      if (old) {
        const ref = ex?.exercise
        const id =
          ref == null ? null : old.find((s, j) => !used.has(j) && s.id === ref) ? ref : resolveExercise(S, ref).id
        const j = old.findIndex((s, k) => !used.has(k) && s.id === id)
        if (j >= 0) {
          used.add(j)
          base = old[j]
        }
      }
      return slotOf(S, ex, base, unit, `${field}[${i}]`, problems)
    })
    .filter((slot) => slot !== null)
}

function placeOnWeekdays(S: AppState, id: string, days: readonly number[]) {
  S.week = S.week && typeof S.week === 'object' ? S.week : {}
  for (let d = 0; d < 7; d++) {
    const ids = idsOf(S.week[d]).filter((x) => x != null && x !== '')
    const has = ids.includes(id)
    const want = days.includes(d)
    if (has === want) continue
    const next = want ? [...ids, id] : ids.filter((x) => x !== id)
    if (next.length) S.week[d] = next
    else delete S.week[d]
  }
}

/**
 * A new routine into `S` (mutated). `input`: { name, exercises: [{ exercise, sets?, reps? | seconds?,
 * weight?, rest_sec?, note? }], weekdays?, unit? }. → { routine } or { problems } (S untouched).
 */
export function createRoutine(S: AppState, input?: DescribedRoutine | null | undefined, { id }: { id?: string } = {}): RoutineResult {
  const problems: RoutineProblem[] = []
  const name = clean(input?.name, ROUTINE_LIMITS.maxName)
  if (!name) problems.push({ field: 'name', problem: 'a routine needs a name' })
  if ((S.routines || []).some((r) => r && String(r.name || '').toLowerCase() === name.toLowerCase())) {
    problems.push({
      field: 'name',
      problem: 'a routine with this name exists already; update it, or pick another name',
    })
  }
  const unit = input?.unit === 'lb' || input?.unit === 'kg' ? input.unit : S.unit === 'lb' ? 'lb' : 'kg'
  const ex = slotsOf(S, input?.exercises, null, unit, 'exercises', problems)
  const days = input?.weekdays == null ? { days: null } : weekdaysOf(input.weekdays)
  if (days.problem) problems.push({ field: 'weekdays', problem: days.problem })
  if (problems.length) return { problems }
  const routine: Routine = {
    id: id || 'mr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name,
    emoji: 'figureStrength',
    ex,
  }
  cleanupSg(routine.ex)
  S.routines = [...(S.routines || []), routine]
  if (days.days) placeOnWeekdays(S, routine.id, days.days)
  return { routine }
}

/**
 * An existing routine changed in `S` (mutated). `patch`: { name?, exercises? (the whole new list),
 * add_exercises? (appended), weekdays? (the days it is on, all of them), unit? }.
 */
export function updateRoutine(S: AppState, routineId: string, patch?: DescribedRoutine | null | undefined): RoutineResult {
  const saved = S.routines || []
  const i = saved.findIndex((r) => r && r.id === routineId)
  const old = saved[i]
  if (!old) return { problems: [{ field: 'routine_id', problem: 'no routine with this id; list_routines has them' }] }
  const problems: RoutineProblem[] = []
  const next = { ...old }
  if (patch?.name != null) {
    const name = clean(patch.name, ROUTINE_LIMITS.maxName)
    if (!name) problems.push({ field: 'name', problem: 'a routine needs a name' })
    else if (saved.some((r, j) => j !== i && r && String(r.name || '').toLowerCase() === name.toLowerCase()))
      problems.push({ field: 'name', problem: 'another routine has this name' })
    else next.name = name
  }
  const unit = patch?.unit === 'lb' || patch?.unit === 'kg' ? patch.unit : S.unit === 'lb' ? 'lb' : 'kg'
  const oldEx = Array.isArray(old.ex) ? old.ex : []
  if (patch?.exercises != null) next.ex = slotsOf(S, patch.exercises, oldEx, unit, 'exercises', problems)
  if (patch?.add_exercises != null)
    next.ex = [...(next.ex || oldEx), ...slotsOf(S, patch.add_exercises, null, unit, 'add_exercises', problems)]
  if ((next.ex || []).length > ROUTINE_LIMITS.maxExercises)
    problems.push({ field: 'exercises', problem: `at most ${ROUTINE_LIMITS.maxExercises}` })
  const days = patch?.weekdays == null ? { days: null } : weekdaysOf(patch.weekdays)
  if (days.problem) problems.push({ field: 'weekdays', problem: days.problem })
  if (problems.length) return { problems }
  if (next.ex !== old.ex) {
    next.ex = next.ex.map((s) => ({ ...s }))
    cleanupSg(next.ex)
  }
  const routines = [...saved]
  routines[i] = next
  S.routines = routines
  if (days.days) placeOnWeekdays(S, routineId, days.days)
  return { routine: next }
}

/** A routine gone from `S` (mutated), off every weekday and date it was planned on. */
export function removeRoutine(S: AppState, routineId: string): RoutineResult & { dropped?: Record<string, string> } {
  const saved = S.routines || []
  const r = saved.find((x) => x && x.id === routineId)
  if (!r) return { problems: [{ field: 'routine_id', problem: 'no routine with this id; list_routines has them' }] }
  S.routines = [...saved]
  S.week = { ...(S.week || {}) }
  S.dayPlan = { ...(S.dayPlan || {}) }
  const dropped = deleteRoutine(S, routineId)
  return { routine: r, dropped }
}

/** The weekdays a routine is planned on, as names. */
export const routineWeekdays = (S: Pick<AppState, 'week'> | null | undefined, id: string) => WEEKDAYS.filter((_, d) => idsOf(S?.week?.[d]).includes(id))
