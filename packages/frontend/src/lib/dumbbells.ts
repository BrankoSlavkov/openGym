// Dumbbells and kettlebells: what a logged weight means (issue #474).
//
// A dumbbell bench press logged at 20 kg can mean one 20 kg bell in each hand or two 10s. The
// app never asked, and everything that reads weights took the number at face value: volume is
// weight × reps, the 1RM is estimated from it, records and progression compare it as it stands.
// So the default, 'as', is exactly that and nothing more: "as entered", counted once, the way
// every set logged before this file existed was counted. Nothing in history is reinterpreted.
//
// An exercise can say what it means instead:
//   'each'  — the weight of one bell. Volume counts both (× 2), unless the exercise is done one
//             arm at a time (per side, or "one arm" / "single arm" in its name): then one bell
//             is all there is, and it counts once.
//   'total' — both bells together. Counted once, as today; the label says so.
// The choice lives on the routine's exercise (cfg.dbLoad, routine-specific) or as the exercise's
// own default (S.dbLoad[exId] = { mode, _ts }, stamped like S.loadKind so a sync keeps the last
// choice). A session stamps the meaning it was logged with on the entry's target, so changing
// the setting later applies from then on and never rewrites what a past set meant.
//
// Records, the 1RM and progression compare like with like: a session logged as 'total' read by
// an exercise that is now 'each' is halved first (and the other way round). Sets logged as
// entered are never converted — nothing says which they meant — so they compare as they always
// did.
//
// The dumbbell inventory (issue #376) is here too: the weights you own, per unit like the plate
// inventory (S.dumbbells[unit] = { weights, _ts }). With one, a dumbbell exercise's progression,
// deloads, warm-ups, drops and stepper land on bells you have instead of on the increment's grid;
// without one nothing changes.
//
// A machine's own weight stack (issue #688) works the same way, per exercise: the weights a
// LifeFitness fly really has (5, 11.3, 18.1 …), as S.stackWeights[exId] = { unit, weights, _ts }.
// It wins over the rack on that one exercise, since it is what that machine really has.
//
// Only lib/exercises.js is imported, so history.ts, progression.ts and plates.ts can all use
// this file without a cycle.

import { exerciseOf as exOf, isBodyweightEq, isAssisted } from './exercises.ts'
import type {
  AppState,
  DbLoadChoice,
  DbLoadMode,
  DumbbellInventory,
  ExerciseId,
  SetRow,
  SetSide,
  StackWeights,
  StampedMap,
  WeightUnit,
  Workout,
  WorkoutEntry,
} from './domain-types.ts'
import type { ExerciseRef } from './bar.ts'
import type { SlotCfg } from './history.ts'

/** A plan as the dumbbell helpers read it. */
type BellCfg = Pick<SlotCfg, 'id' | 'side' | 'dbLoad' | 'bodyweight' | 'assisted'>

const unitOf = (S?: Pick<AppState, 'unit'> | null | undefined): WeightUnit => (S?.unit === 'lb' ? 'lb' : 'kg')
const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const tidy = (w: number): number => Math.round(w * 1000) / 1000

/** Equipment you hold one of in each hand. */
const BELL_EQ: ReadonlySet<string | undefined> = new Set(['dumbbell', 'kettlebell'])
/** Whether the meaning of the weight is worth asking about for this exercise (object or id). */
export const isBellEx = (exOrId: ExerciseRef): boolean => BELL_EQ.has(exOf(exOrId)?.eq)

/** A stored meaning ('as' | 'each' | 'total'), or null when there is none. S.dbLoad holds `{ mode, _ts }`. */
export function dbLoadOf(value: unknown): DbLoadMode | null {
  const m = isMap(value) ? value.mode : value
  return m === 'each' || m === 'total' || m === 'as' ? m : null
}

/**
 * What a weight means for this exercise right now: the routine's own choice (cfg.dbLoad), else
 * the exercise's default (S.dbLoad), else 'as' (as entered, today's behaviour).
 */
export function dbLoadFor(
  S?: Pick<AppState, 'dbLoad'> | null | undefined,
  cfgOrId?: BellCfg | ExerciseId | null | undefined,
): DbLoadMode {
  const cfg: BellCfg = typeof cfgOrId === 'string' ? { id: cfgOrId } : cfgOrId || {}
  return dbLoadOf(cfg.dbLoad) || dbLoadOf(cfg.id == null ? undefined : S?.dbLoad?.[cfg.id]) || 'as'
}

/**
 * S.dbLoad with the exercise's default set to `mode`. Going back to "as entered" is a stamped
 * null rather than a deleted key, so it wins a sync against the other device's older choice.
 */
export const withDbLoad = (
  map: StampedMap<DbLoadChoice> | null | undefined,
  exId: ExerciseId,
  mode: unknown,
  now: number = Date.now(),
): StampedMap<DbLoadChoice> => ({
  ...(isMap(map) ? map : {}),
  [exId]: { mode: mode === 'each' || mode === 'total' ? mode : null, _ts: now },
})

// One arm at a time means one bell, whatever the setting says. "Alternating" curls still hold
// two, so only the words that say a single arm or hand count.
const ONE_ARM = /\b(one|single)[- ]?(arm|hand|handed)\b/i

/** Whether this exercise uses a single bell: logged per side, or named one-arm. */
export const isOneArm = (cfg?: BellCfg | null | undefined): boolean => !!cfg?.side || ONE_ARM.test(exOf(cfg?.id)?.n || '')
/** How many bells are lifted at once: 1 for one-arm work, else 2. */
export const bellsIn = (cfg?: BellCfg | null | undefined): 1 | 2 => (isOneArm(cfg) ? 1 : 2)

/**
 * A freestyle entry's target with the meaning it is logged in stamped on it, as buildPlannedEntry
 * stamps a planned one: `cfg` as it is when the exercise is "as entered".
 */
export function withMeaning<C extends BellCfg>(
  S: Pick<AppState, 'dbLoad'> | null | undefined,
  cfg: C,
  id: ExerciseId | undefined = cfg?.id,
): C {
  const m = dbLoadFor(S, { ...(cfg || {}), id })
  return m === 'as' ? { ...cfg } : { ...cfg, dbLoad: m }
}

/** The meaning a logged entry was saved with: its target's stamp, 'as' when it has none. */
export const entryDbLoad = (entry?: WorkoutEntry | null | undefined): DbLoadMode => dbLoadOf(entry?.target?.dbLoad) || 'as'
const cfgOfEntry = (entry?: WorkoutEntry | null | undefined): BellCfg => ({ ...(entry?.target || {}), id: entry?.id })

/** What one logged kilo of this entry is worth in volume: 2 for "each" on two bells, else 1. */
export const volumeFactor = (entry?: WorkoutEntry | null | undefined): number => (entryDbLoad(entry) === 'each' ? bellsIn(cfgOfEntry(entry)) : 1)

/**
 * The factor that turns a weight meant as `from` into the same load meant as `to`. Only the two
 * explicit meanings convert; "as entered" is taken at face value both ways, and a one-arm
 * exercise has one bell, so each and total are the same number there.
 */
export function meaningFactor(
  from?: DbLoadMode | null | undefined,
  to?: DbLoadMode | null | undefined,
  cfg?: BellCfg | null | undefined,
): number {
  if (from === to || from === 'as' || to === 'as' || !from || !to) return 1
  const n = bellsIn(cfg)
  if (n === 1) return 1
  return from === 'each' ? n : 1 / n
}

const scaleLoad = <R extends SetRow | SetSide>(row: R, f: number): R => {
  if (!isMap(row)) return row
  const out: R = { ...row }
  if (Number.isFinite(Number(row.w)) && row.w != null) out.w = tidy(Number(row.w) * f)
  if (Array.isArray(row.drops))
    out.drops = row.drops.map((d) => (isMap(d) ? { ...d, w: tidy((Number(d.w) || 0) * f) } : d))
  return out
}
const scaleRow = (row: SetRow, f: number): SetRow => {
  const out = scaleLoad(row, f)
  const sides = row?.sides
  if (isMap(sides)) out.sides = { ...sides, L: scaleLoad(sides.L, f), R: scaleLoad(sides.R, f) }
  return out
}

/**
 * The entry with its weights read as `to`: a scaled copy when the meanings differ (see
 * meaningFactor), the entry itself otherwise. For comparing, never for storing.
 */
export function entryAs<E extends WorkoutEntry>(entry: E, to: DbLoadMode): E {
  const from = entryDbLoad(entry)
  const f = meaningFactor(from, to, cfgOfEntry(entry))
  if (f === 1) return entry
  const out: E = {
    ...entry,
    target: { ...(entry.target || {}), dbLoad: to },
    sets: (entry.sets || []).map((s) => scaleRow(s, f)),
  }
  if (entry.topW != null && Number(entry.topW) > 0) out.topW = tidy(entry.topW * f)
  return out
}

/** A workout with every entry of `exId` read as `to` (entryAs); the workout itself when nothing changes. */
export function workoutAs<W extends Workout>(w: W, exId: ExerciseId, to?: DbLoadMode | null | undefined): W {
  if (!to || to === 'as' || !Array.isArray(w?.entries)) return w
  let changed = false
  const entries = w.entries.map((e) => {
    if (e?.id !== exId) return e
    const next = entryAs(e, to)
    if (next !== e) changed = true
    return next
  })
  return changed ? { ...w, entries } : w
}

/**
 * The state with one exercise's history read as `to`, for the readers that compare it: records,
 * the 1RM, the progression that builds today's rows. The state itself when nothing converts,
 * which is always the case for an exercise that never chose a meaning.
 */
export function historyAs<T extends Pick<AppState, 'workouts'>>(S: T, exId: ExerciseId, to?: DbLoadMode | string | null | undefined): T {
  const mode = dbLoadOf(to)
  if (!S || !to || to === 'as' || !Array.isArray(S.workouts)) return S
  let changed = false
  const workouts = S.workouts.map((w) => {
    const next = workoutAs(w, exId, mode)
    if (next !== w) changed = true
    return next
  })
  return changed ? { ...S, workouts } : S
}

/**
 * The meaning an exercise's history is read in when no session is asking: the exercise's own
 * default, else the meaning it was last logged with, else 'as'.
 */
export function currentDbLoad(S: Pick<AppState, 'dbLoad' | 'workouts'> | null | undefined, exId: ExerciseId): DbLoadMode {
  const own = dbLoadOf(S?.dbLoad?.[exId])
  if (own) return own
  const ws = Array.isArray(S?.workouts) ? S.workouts : []
  for (let i = ws.length - 1; i >= 0; i--) {
    const list = ws[i]?.entries ?? []
    for (let j = list.length - 1; j >= 0; j--)
      if (list[j]?.id === exId && list[j]?.target?.dbLoad) return entryDbLoad(list[j])
  }
  return 'as'
}

// ---- dumbbell inventory (issue #376) ---------------------------------------------------------

/** The quick lists the inventory editor offers, per unit: 2–50 kg in 2s, 5–100 lb in 5s. */
const DB_PRESETS: Record<WeightUnit, { from: number; to: number; step: number }> = { kg: { from: 2, to: 50, step: 2 }, lb: { from: 5, to: 100, step: 5 } }
export const presetWeights = (unit?: string | null | undefined): number[] => {
  const p = DB_PRESETS[unit === 'lb' ? 'lb' : 'kg']
  const out: number[] = []
  for (let w = p.from; w <= p.to + 1e-9; w += p.step) out.push(tidy(w))
  return out
}
/** Sorted, de-duplicated, positive weights out of anything list-shaped. */
const listOf = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
export const cleanWeights = (list: unknown): number[] =>
  [
    ...new Set(
      listOf(list)
        .map(Number)
        .filter((w) => Number.isFinite(w) && w > 0 && w < 10000)
        .map(tidy),
    ),
  ].sort((a, b) => a - b)

/** The dumbbells this profile owns for its unit, lightest first; [] when it has not said. */
export const dumbbellsOf = (S?: Pick<AppState, 'unit' | 'dumbbells'> | null | undefined): number[] => cleanWeights(S?.dumbbells?.[unitOf(S)]?.weights)
/** Whether this profile has listed its dumbbells for its unit. */
export const ownsDumbbells = (S?: Pick<AppState, 'unit' | 'dumbbells'> | null | undefined): boolean => dumbbellsOf(S).length > 0

/**
 * S.dumbbells with the profile's unit set to `weights`, stamped. An empty list is "no inventory"
 * again, kept as a stamped entry (like the standard plate set) so it wins a sync too. Kept per
 * unit and never converted: a 20 lb bell is not a 9.07 kg one.
 */
export const withDumbbells = (
  S: Pick<AppState, 'unit' | 'dumbbells'> | null | undefined,
  weights: unknown,
  now: number = Date.now(),
): DumbbellInventory => ({
  ...(isMap(S?.dumbbells) ? S.dumbbells : {}),
  [unitOf(S)]: { weights: cleanWeights(weights), _ts: now },
})

// "I own no dumbbells" (Discord, deamondo): an empty list means any weight, so owning none is a
// switch of its own. It sits in the same stamped map under `none` ({ on, _ts }), not under a unit,
// since no bells is no bells in kg and lb alike; the map's per-key merge keeps the last flip.
// lib/equipment.js then keeps dumbbell lifts out like missing equipment, and the Coach's library
// (api/coach/core/library.js) reads the same key.
/** Whether this profile said it owns no dumbbells at all. */
export const ownsNoDumbbells = (S?: Pick<AppState, 'dumbbells'> | null | undefined): boolean => S?.dumbbells?.none?.on === true
/** S.dumbbells with the "none" switch set, stamped. Off is kept as a stamped false, so it wins a sync. */
export const withNoDumbbells = (
  S: Pick<AppState, 'dumbbells'> | null | undefined,
  on: unknown,
  now: number = Date.now(),
): DumbbellInventory => ({
  ...(isMap(S?.dumbbells) ? S.dumbbells : {}),
  none: { on: !!on, _ts: now },
})

/**
 * The loads this exercise can be done at with the bells you own, lightest first, in the unit and
 * meaning the sets are logged in; null when the inventory does not apply and the increment's grid
 * stays in charge. Only dumbbell exercises with a load of their own: an added-weight (bodyweight)
 * entry or a kettlebell keeps its grid. An exercise logged as both bells together on two bells
 * moves in pairs (2 × each weight); every other meaning moves one bell at a time.
 */
/** The settings the owned-weight helpers read. */
export type OwnedState = Pick<AppState, 'unit' | 'dumbbells' | 'dbLoad' | 'stackWeights'>
export function ownedWeightsFor(S?: OwnedState | null | undefined, cfg?: BellCfg | null | undefined): number[] | null {
  const bw = cfg?.bodyweight != null ? !!cfg.bodyweight : isBodyweightEq(cfg?.id)
  if (bw) return null
  // An assistance machine's stack is help, not load, and its progression runs the other way.
  const stack = isAssisted({ ...(cfg || {}) }) ? [] : stackOf(S, cfg?.id)
  if (stack.length) return stack
  const ex = exOf(cfg?.id)
  if (ex?.eq !== 'dumbbell') return null
  const ws = dumbbellsOf(S)
  if (!ws.length) return null
  return dbLoadFor(S, cfg) === 'total' && bellsIn(cfg) === 2 ? ws.map((w) => tidy(w * 2)) : ws
}

/** Which list ownedWeightsFor answers from: 'stack', 'dumbbells', or null for the increment. */
export function ownedKindFor(S?: OwnedState | null | undefined, cfg?: BellCfg | null | undefined): 'stack' | 'dumbbells' | null {
  if (!ownedWeightsFor(S, cfg)) return null
  return stackOf(S, cfg?.id).length ? 'stack' : 'dumbbells'
}

// ---- a machine's own weight stack (issue #688) -------------------------------------------------

/** Equipment with a pin-selected stack of its own. Your own exercises can have one too. */
const STACK_EQ: ReadonlySet<string | undefined> = new Set(['leverage machine', 'cable', 'sled machine'])
/** Whether the exercise (object or id) gets the stack editor: a machine or cable, not assistance. */
export function canHaveStack(exOrId: ExerciseRef): boolean {
  const ex = typeof exOrId === 'string' ? exOf(exOrId) : exOrId
  if (!ex || isAssisted(ex)) return false
  return STACK_EQ.has(ex.eq) || ('custom' in ex && ex.custom === true)
}

/**
 * The weights this exercise's machine has, lightest first, in the profile's unit; [] when none
 * are listed. Kept in the unit they were typed in, so a stack entered in kg and read by a profile
 * now in lb is converted (to the tenth), not reinterpreted: the plates on the machine stay put.
 */
export function stackOf(S?: Pick<AppState, 'unit' | 'stackWeights'> | null | undefined, exId?: ExerciseId | null | undefined): number[] {
  const e = exId != null && isMap(S?.stackWeights) ? S?.stackWeights?.[exId] : null
  if (!e || !isMap(e)) return []
  const ws = cleanWeights(e.weights)
  const from = e.unit === 'lb' ? 'lb' : 'kg',
    to = unitOf(S)
  if (from === to) return ws
  return cleanWeights(ws.map((w) => Math.round((to === 'lb' ? w / LB_KG : w * LB_KG) * 10) / 10))
}
const LB_KG = 0.45359237

/**
 * S.stackWeights with this exercise's list set to `weights` in the profile's unit, stamped. An
 * empty list is "no stack" again, kept as a stamped entry so the clear wins a sync too.
 */
export function withStack(
  S: Pick<AppState, 'unit' | 'stackWeights'> | null | undefined,
  exId: ExerciseId,
  weights: unknown,
  now: number = Date.now(),
): StampedMap<StackWeights> {
  const ws = cleanWeights(weights)
  return {
    ...(isMap(S?.stackWeights) ? S.stackWeights : {}),
    [exId]: ws.length ? { unit: unitOf(S), weights: ws, _ts: now } : { _ts: now },
  }
}

/** An even stack for the quick fill: `count` weights from `first` (or `step` when 0) up by `step`. */
export function stackFromStep(first: unknown, step: unknown, count: unknown): number[] {
  const a = Number(first) || 0,
    d = Number(step) || 0,
    n = Math.min(100, Math.max(0, Math.floor(Number(count) || 0)))
  if (!(d > 0)) return []
  const out: number[] = []
  for (let i = 0; i < n; i++) out.push(tidy((a > 0 ? a : d) + d * i))
  return cleanWeights(out)
}

/**
 * Several weights typed or pasted at once (#926): one per line, or separated by commas, semicolons
 * or spaces ("5, 11.3, 18.1" or a column copied from a sheet). `decimalComma` is whether this
 * language writes 2,5 for two and a half; then a comma between two digits is that decimal comma
 * and only a comma with a space after it, a line break, a semicolon or a space separates. Units
 * typed along ("20 kg") are ignored. Returns the clean list: sorted, no duplicates, nothing <= 0.
 */
export function parseWeightList(text: unknown, decimalComma: boolean = false): number[] {
  let s = String(text || '')
    .replace(/(kg|lbs?)\b/gi, ' ')
    .replace(/[،，、；]/g, ' ')
  s = decimalComma ? s.replace(/,(?=\s|$)/g, ' ') : s.replace(/,/g, ' ')
  return cleanWeights(
    s
      .split(/[\s;]+/)
      .filter(Boolean)
      .map((tok) => {
        const n = tok.replace(',', '.')
        return /^\d*\.?\d+$/.test(n) ? Number(n) : NaN
      }),
  )
}

const EPS = 1e-6
/** The `n`-th owned weight above `w` (the nearest one for an off-list weight); null past the heaviest. */
export function ownedUp(ws: readonly number[] | null | undefined, w: unknown, n: number = 1): number | null {
  const above = (ws || []).filter((x) => x > (Number(w) || 0) + EPS)
  if (!above.length) return null
  return above[Math.min(n, above.length) - 1] ?? null
}
/** The nearest owned weight below `w`; null under the lightest. */
export function ownedDown(ws: readonly number[] | null | undefined, w: unknown): number | null {
  const below = (ws || []).filter((x) => x < (Number(w) || 0) - EPS)
  return below[below.length - 1] ?? null
}
/** The heaviest owned weight at or under `x`, else the lightest you have. */
export function ownedFloor(ws: readonly number[] | null | undefined, x: number): number {
  const list = ws || []
  const under = list.filter((v) => v <= x + EPS)
  return under[under.length - 1] ?? list[0] ?? 0
}
/** One tap of a stepper over owned weights: the neighbour in that direction, or where it is at either end. */
export function stepOwned(ws: readonly number[] | null | undefined, v: unknown, dir: number): number {
  const next = dir > 0 ? ownedUp(ws, v) : ownedDown(ws, v)
  return next ?? (Number(v) || 0)
}
/**
 * A deload over owned weights: the owned weight nearest `w × factor` that is lighter than `w`,
 * the heavier of two equally near. With nothing lighter it holds `w`.
 */
export function ownedDeload(ws: readonly number[] | null | undefined, w: number, factor: number): number {
  const below = (ws || []).filter((x) => x < w - EPS)
  if (!below.length) return w
  const ideal = w * factor
  return below.reduce<number>(
    (best, x) =>
      Math.abs(x - ideal) < Math.abs(best - ideal) - EPS ||
      (Math.abs(x - ideal) <= Math.abs(best - ideal) + EPS && x > best)
        ? x
        : best,
    below[0] ?? w,
  )
}
/**
 * The owned weights either side of an ideal load, for the Epley deload (progression.ts
 * selectDeloadCandidate): the nearest at or under it and the nearest at or over it, never above
 * `max` (or at it, when `strict`).
 */
export function ownedAround(ideal: number, ws: readonly number[] | null | undefined, max: number, strict?: boolean): number[] {
  if (!(ideal > 0) || !(max > 0)) return []
  const ok = (ws || []).filter((x) => x > 0 && x <= max + 1e-9 && (!strict || x < max - 1e-9))
  const low = ok.filter((x) => x <= ideal + EPS).pop()
  const high = ok.find((x) => x >= ideal - EPS)
  return [...new Set([low, high].filter((x): x is number => x != null))].sort((a, b) => a - b)
}
