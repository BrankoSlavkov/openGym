// Which muscles an exercise trains, and how hard — the data behind every muscle map.
//
// The exercise dataset names muscles in free text and is not consistent about it:
// "quads" and "quadriceps" are the same thing, so are "lats" and "latissimus dorsi", "core"
// and "abdominals". Every spelling collapses onto the muscles the body map can draw, via
// ALIAS below. Anything genuinely undrawable (hands, ankles, "cardiovascular system") maps
// to null and is dropped rather than guessed at.
//
// Since 1.4.5 the shoulder is three heads (front, side, rear delts, #638) and the lats are
// their own muscle, apart from the upper back. The catalogue names the head of every exercise.
// A plain "shoulders" (a custom exercise, an older plan, a muscle snapshot from before) is still
// a shoulder: it is the generic `deltoids`, shown as "Shoulders" and credited to all three
// heads, the front most (GENERIC). And "Lats & upper back" was one muscle before: a custom
// exercise or snapshot saved before the split (no `mv: 2`) that names it gets both (LEGACY).

import { isWarmupRow } from './workout-model.ts'
import { EXIDX, smOf, isBuiltinEx } from './exercises.ts'
import { todayISO, weekKey, MONDAY } from './format.ts'
import { queueOf } from './queue.ts'
import { workoutAt } from './history.ts'
import type { AppState, Routine, RoutineSlot, SetRow, Workout } from './domain-types.ts'

/** Effective sets (or a 0 to 1 share) per muscle slug. */
export type MuscleLoad = Record<string, number>
/** Shade level 0 to 4 per muscle slug. */
export type MuscleLevels = Record<string, number>

/**
 * Anything muscle metadata can be read from: a catalogue or custom exercise, a logged entry with
 * its snapshot, a routine slot, a plan file's exercise. Every field is free text from the outside.
 */
export interface MuscleSource {
  id?: string
  n?: string
  bp?: string
  tg?: string | null
  mg?: string | null
  sm?: string | string[] | null
  primaries?: unknown
  primaryMuscles?: unknown
  primary?: unknown
  secondaries?: unknown
  secondaryMuscles?: unknown
  secondary?: unknown
  muscleGroups?: unknown
  muscles?: unknown
  targetMuscles?: unknown
  muscleWeights?: unknown
  muscleSnapshot?: MuscleSource | null
  mv?: string | number
  custom?: boolean
}

/** What exerciseMuscleSnapshot freezes into a logged entry. */
export interface MuscleSnapshotOut {
  mv?: number
  n?: string
  bp?: string
  muscleWeights?: MuscleLoad
  primaries?: string[]
  secondaries?: string[]
  muscleGroups?: string[]
}

// The muscles a map can shade, in head-to-toe order — also the order of any list
// built from them, so "what am I neglecting" reads top-down like a body.
export const MUSCLES: readonly string[] = [
  'trapezius',
  'front-delts',
  'side-delts',
  'rear-delts',
  'chest',
  'lats',
  'upper-back',
  'serratus',
  'biceps',
  'triceps',
  'forearm',
  'abs',
  'obliques',
  'lower-back',
  'gluteal',
  'quadriceps',
  'hamstring',
  'adductors',
  'hip-flexors',
  'calves',
  'tibialis',
]

// A picked list in the map's own order rather than the order the chips were tapped in — two
// people building the same exercise get the same exercise. Unknown names keep their place at the end.
export const inMuscleOrder = (list?: readonly string[] | null | undefined): string[] => {
  // A generic shoulder sorts where its first head does.
  const at = (m: string): number => {
    const heads = GENERIC[m]
    const i = MUSCLES.indexOf(heads ? (Object.keys(heads)[0] ?? m) : m)
    return i < 0 ? MUSCLES.length : i
  }
  return [...(list || [])].sort((a, b) => at(a) - at(b))
}

// A muscle name that stands for several of the map's muscles, with each one's share. Only the
// shoulder: a generic shoulder exercise is mostly pressing, so the front head leads.
export const GENERIC: Readonly<Record<string, Readonly<Record<string, number>>>> = Object.freeze({
  deltoids: Object.freeze({ 'front-delts': 1, 'side-delts': 0.6, 'rear-delts': 0.4 }),
})
/** The map's muscles a slug stands for: itself, or a generic one's heads. */
export const expandSlug = (slug?: string | null | undefined): string[] => {
  const heads = slug ? GENERIC[slug] : undefined
  return heads ? Object.keys(heads) : slug ? [slug] : []
}
// What a slug meant before the 1.4.5 split, for data saved before it (no `mv: 2`).
const LEGACY: Record<string, string[]> = { 'upper-back': ['lats', 'upper-back'] }
/** The muscle-model version written on custom exercises and snapshots since the split. */
export const MUSCLE_MODEL = 2
// A catalogue exercise is always the current model, also as a copy of its row (a spread of
// EXIDX[id]); only a custom exercise, a plan file's or a history snapshot can be older.
const isCatalogueCopy = (ex: MuscleSource): boolean =>
  !ex.custom && !ex.muscleWeights && !!ex.id && !!EXIDX[ex.id] && isBuiltinEx(EXIDX[ex.id])
const isLegacy = (ex?: MuscleSource | null | undefined): boolean =>
  !!ex && typeof ex === 'object' && ex.mv !== MUSCLE_MODEL && !isBuiltinEx(ex) && !isCatalogueCopy(ex)
/** A slug's weight in a weights map: a generic one counts as its strongest head. */
export function slugWeight(weights: MuscleLoad | null | undefined, slug: string): number {
  if (!weights) return 0
  const heads = GENERIC[slug]
  if (heads) return Math.max(0, ...Object.keys(heads).map((h) => weights[h] || 0))
  return weights[slug] || 0
}

// Drawn as the silhouette, never shaded: they carry no training load.
export const INERT = ['head', 'hair', 'neck', 'hands', 'feet', 'knees', 'ankles']

// Display names. The cardio pseudo-muscle keeps the dataset's own lowercase spelling: every
// place that shows it capitalises with CSS.
export const MUSCLE_NAME: Record<string, string> = {
  trapezius: 'Traps',
  deltoids: 'Shoulders',
  'front-delts': 'Front delts',
  'side-delts': 'Side delts',
  'rear-delts': 'Rear delts',
  chest: 'Chest',
  lats: 'Lats',
  'upper-back': 'Upper back',
  serratus: 'Serratus',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearm: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  'lower-back': 'Lower back',
  gluteal: 'Glutes',
  quadriceps: 'Quads',
  hamstring: 'Hamstrings',
  adductors: 'Adductors',
  'hip-flexors': 'Hip flexors',
  calves: 'Calves',
  tibialis: 'Shins',
  'cardiovascular system': 'cardiovascular system',
}

// Every spelling that occurs in the dataset's `tg` and `sm` fields. null = not drawable.
const ALIAS: Record<string, string | null> = {
  // primaries
  abs: 'abs',
  pectorals: 'chest',
  biceps: 'biceps',
  glutes: 'gluteal',
  delts: 'deltoids',
  'front delts': 'front-delts',
  'side delts': 'side-delts',
  'rear delts': 'rear-delts',
  triceps: 'triceps',
  'upper back': 'upper-back',
  lats: 'lats',
  calves: 'calves',
  quads: 'quadriceps',
  forearms: 'forearm',
  hamstrings: 'hamstring',
  spine: 'lower-back',
  traps: 'trapezius',
  adductors: 'adductors',
  'serratus anterior': 'serratus',
  abductors: 'gluteal',
  'levator scapulae': 'trapezius',
  'cardiovascular system': 'cardiovascular system',
  // secondaries
  shoulders: 'deltoids',
  deltoids: 'deltoids',
  'rear deltoids': 'rear-delts',
  // The cuff's visible, trainable part is at the back of the shoulder (external rotation).
  'rotator cuff': 'rear-delts',
  quadriceps: 'quadriceps',
  core: 'abs',
  abdominals: 'abs',
  'lower abs': 'abs',
  chest: 'chest',
  'upper chest': 'chest',
  'hip flexors': 'hip-flexors',
  obliques: 'obliques',
  'lower back': 'lower-back',
  rhomboids: 'upper-back',
  trapezius: 'trapezius',
  back: 'upper-back',
  'latissimus dorsi': 'lats',
  brachialis: 'biceps',
  soleus: 'calves',
  shins: 'tibialis',
  wrists: 'forearm',
  'wrist flexors': 'forearm',
  'wrist extensors': 'forearm',
  'grip muscles': 'forearm',
  groin: 'adductors',
  'inner thighs': 'adductors',
  ankles: null,
  feet: null,
  hands: null,
  'ankle stabilizers': null,
  sternocleidomastoid: null,
}

// Custom exercises carry only a body part, so they fall back to it. Weights inside a
// group sum to 1 — "upper legs" spreads over three muscles rather than counting triple.
const BY_BODYPART: Record<string, MuscleLoad> = {
  chest: { chest: 1 },
  back: { lats: 0.4, 'upper-back': 0.4, 'lower-back': 0.2 },
  shoulders: { 'front-delts': 0.4, 'side-delts': 0.4, 'rear-delts': 0.2 },
  'upper arms': { biceps: 0.5, triceps: 0.5 },
  'lower arms': { forearm: 1 },
  waist: { abs: 0.7, obliques: 0.3 },
  'upper legs': { quadriceps: 0.4, hamstring: 0.35, gluteal: 0.25 },
  'lower legs': { calves: 0.8, tibialis: 0.2 },
  neck: { trapezius: 1 },
  'full body': { chest: 0.2, lats: 0.1, 'upper-back': 0.1, gluteal: 0.2, quadriceps: 0.2, hamstring: 0.1, abs: 0.1 },
  cardio: {},
}

const SECONDARY = 0.4 // a supporting muscle counts this much against a primary

const arrayOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : value == null || value === '' ? [] : [value])

function firstPresent(object: MuscleSource | null | undefined, keys: readonly (keyof MuscleSource)[]): unknown {
  if (!object || typeof object !== 'object') return null
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(object, key)) return object[key]
  }
  return null
}

// Completed history entries may retain a nested snapshot after their custom exercise is
// deleted from the profile catalogue. Prefer that snapshot when the outer entry has no muscle
// metadata of its own, while keeping direct/legacy entry fields authoritative when present.
function metadataOf<T extends MuscleSource | null | undefined>(ex: T): T | MuscleSource {
  if (!ex || typeof ex !== 'object') return ex
  const DIRECT_KEYS: (keyof MuscleSource)[] = [
    'muscleGroups',
    'muscles',
    'targetMuscles',
    'muscleWeights',
    'primaries',
    'primaryMuscles',
    'primary',
    'secondaries',
    'secondaryMuscles',
    'secondary',
  ]
  const hasDirect =
    DIRECT_KEYS.some((key) => Object.prototype.hasOwnProperty.call(ex, key)) ||
    [ex.tg, ex.mg, ...arrayOf(ex.sm)].some((value) => value != null && value !== '')
  return !hasDirect && ex.muscleSnapshot && typeof ex.muscleSnapshot === 'object' && !Array.isArray(ex.muscleSnapshot)
    ? ex.muscleSnapshot
    : ex
}

function explicitPartsOf(ex?: MuscleSource | null | undefined): { primary: unknown[]; secondary: unknown[] } | null {
  if (!ex || typeof ex !== 'object') return null
  const primary = firstPresent(ex, ['primaries', 'primaryMuscles', 'primary'])
  const secondary = firstPresent(ex, ['secondaries', 'secondaryMuscles', 'secondary'])
  if (primary !== null || secondary !== null)
    return {
      primary: arrayOf(primary),
      secondary: arrayOf(secondary),
    }
  return null
}

function explicitGroupsOf(ex?: MuscleSource | null | undefined): unknown[] | null {
  if (!ex || typeof ex !== 'object') return null
  if (Object.prototype.hasOwnProperty.call(ex, 'muscleGroups')) {
    const groups = arrayOf(ex.muscleGroups)
    return groups.length ? groups : null
  }
  if (Object.prototype.hasOwnProperty.call(ex, 'muscles')) {
    const groups = arrayOf(ex.muscles)
    return groups.length ? groups : null
  }
  if (Object.prototype.hasOwnProperty.call(ex, 'targetMuscles')) {
    const groups = arrayOf(ex.targetMuscles)
    return groups.length ? groups : null
  }
  return null
}

/** True only when the catalogue explicitly supplied muscle groups, not a body-part fallback. */
export function hasExplicitMuscleMetadata(entry?: MuscleSource | null | undefined): boolean {
  const ex = metadataOf(entry)
  if (!ex || typeof ex !== 'object') return false
  const parts = explicitPartsOf(ex)
  if (parts && [...parts.primary, ...parts.secondary].some((value) => canonicalMuscle(value))) return true
  const groups = explicitGroupsOf(ex)
  if (groups && groups.some((value) => canonicalMuscle(value))) return true
  return [ex.tg, ex.mg, ...arrayOf(smOf(ex))].some((value) => canonicalMuscle(value))
}

export function canonicalMuscle(value: unknown): string | null {
  const name = String(value || '')
    .toLowerCase()
    .trim()
  if (MUSCLES.includes(name) || GENERIC[name]) return name
  return ALIAS[name] || null
}

// `legacy`: the values come from before the split, so "Lats & upper back" is both again.
function canonicalUnique(values?: readonly unknown[] | null | undefined, legacy = false): string[] {
  const out: string[] = []
  for (const value of values || []) {
    const slug = canonicalMuscle(value)
    const old = legacy && slug ? LEGACY[slug] : undefined
    for (const s of old ?? [slug]) if (s && !out.includes(s)) out.push(s)
  }
  return out
}

/** Canonical unique muscle groups, accepting new primary/secondary arrays and legacy fields. */
export function muscleGroupsOf(entry?: MuscleSource | null | undefined): string[] {
  const ex = metadataOf(entry)
  const parts = explicitPartsOf(ex)
  const explicit = explicitGroupsOf(ex)
  const useParts = parts && [...parts.primary, ...parts.secondary].some((value) => canonicalMuscle(value))
  const source = parts && useParts ? [...parts.primary, ...parts.secondary] : explicit || [ex?.tg, ex?.mg, ...arrayOf(smOf(ex))]
  const out = canonicalUnique(source, isLegacy(ex))
  if (!out.length && !useParts) {
    canonicalUnique(Object.keys((ex?.bp && BY_BODYPART[ex.bp]) || {})).forEach((slug) => out.push(slug))
  }
  return out
}

/** True when any requested group matches; an empty request is an intentionally unfiltered query. */
export function matchesMuscleGroups(ex: MuscleSource | null | undefined, requested: unknown): boolean {
  const wanted = arrayOf(requested)
    .map(canonicalMuscle)
    .filter((g): g is string => !!g)
  if (!wanted.length) return true
  // A generic shoulder matches every head and each head matches a generic shoulder.
  const groups = new Set(muscleGroupsOf(ex).flatMap((g) => [g, ...expandSlug(g)]))
  return wanted.some((group) => expandSlug(group).some((g) => groups.has(g)) || groups.has(group))
}

// Fatigue, strength and the balance map ask for the muscles of every entry of every workout on
// each Stats render. A catalogue exercise always answers the same, so its answer is kept (and
// handed out as a copy, since callers are free to change what they get).
const builtinWeights = new WeakMap<object, MuscleLoad>()
const builtinMuscles = new WeakMap<object, MuscleLoad>()

/** Complete muscle-weight metadata, including explicit zero-credit associations. */
export function muscleWeightsOf(ex?: MuscleSource | null | undefined): MuscleLoad {
  if (!ex) return {}
  if (isBuiltinEx(ex)) {
    let w = builtinWeights.get(ex)
    if (!w) builtinWeights.set(ex, (w = weightsOf(ex)))
    return { ...w }
  }
  return weightsOf(ex)
}

function weightsOf(ex: MuscleSource): MuscleLoad {
  const sourceEx = metadataOf(ex)
  if (sourceEx !== ex) return muscleWeightsOf(sourceEx)
  const legacy = isLegacy(ex)
  if (ex.muscleWeights && typeof ex.muscleWeights === 'object' && !Array.isArray(ex.muscleWeights)) {
    const snapshot: MuscleLoad = {}
    const put = (slug: string, weight: number): void => {
      snapshot[slug] = Math.max(snapshot[slug] ?? 0, weight)
    }
    for (const [key, value] of Object.entries(ex.muscleWeights)) {
      const weight = Number(value)
      if (!Number.isFinite(weight) || weight < 0 || weight > 1) continue
      const heads = GENERIC[key]
      const old = legacy ? LEGACY[key] : undefined
      if (heads) for (const [head, f] of Object.entries(heads)) put(head, Math.round(weight * f * 100) / 100)
      else if (old) old.forEach((slug) => put(slug, weight))
      else if (MUSCLES.includes(key)) put(key, weight)
    }
    if (Object.keys(snapshot).length) return snapshot
  }
  const out: MuscleLoad = {}
  const put = (slug: string, w: number): void => {
    out[slug] = Math.max(out[slug] || 0, w)
  }
  const add = (name: unknown, w: number): void => {
    const slug = canonicalMuscle(name)
    if (!slug) return
    const heads = GENERIC[slug]
    const old = legacy ? LEGACY[slug] : undefined
    if (heads) for (const [head, f] of Object.entries(heads)) put(head, Math.round(w * f * 100) / 100)
    else if (old) old.forEach((s) => put(s, w))
    else put(slug, w)
  }
  const parts = explicitPartsOf(ex)
  const explicit = explicitGroupsOf(ex)
  const useParts = parts && [...parts.primary, ...parts.secondary].some((value) => canonicalMuscle(value))
  if (parts && useParts) {
    parts.primary.forEach((m) => add(m, 1))
    parts.secondary.forEach((m) => add(m, SECONDARY))
  } else if (explicit) explicit.forEach((m) => add(m, 1))
  else {
    add(ex.tg, 1)
    add(ex.mg, SECONDARY)
    arrayOf(smOf(ex)).forEach((m) => add(m, SECONDARY))
  }
  // Nothing recognised (custom exercises, or a target we don't draw) — use the body part.
  if (!Object.keys(out).length) Object.assign(out, (ex.bp && BY_BODYPART[ex.bp]) || {})
  return out
}

/** Muscles one exercise trains: positive effective stimulus only. */
export function musclesOf(ex?: MuscleSource | null | undefined): MuscleLoad {
  if (ex && isBuiltinEx(ex)) {
    let m = builtinMuscles.get(ex)
    if (!m) builtinMuscles.set(ex, (m = positiveOf(muscleWeightsOf(ex))))
    return { ...m }
  }
  return positiveOf(muscleWeightsOf(ex))
}
const positiveOf = (weights: MuscleLoad): MuscleLoad => Object.fromEntries(Object.entries(weights).filter(([, weight]) => weight > 0))

/** Snapshot display and weighted muscle metadata into a completed history entry. */
export function exerciseMuscleSnapshot(ex?: MuscleSource | null | undefined): MuscleSnapshotOut {
  if (!ex || typeof ex !== 'object') return {}
  const out: MuscleSnapshotOut = { mv: MUSCLE_MODEL }
  if (ex.n != null) out.n = ex.n
  if (ex.bp != null) out.bp = ex.bp
  const weights = muscleWeightsOf(ex)
  if (Object.keys(weights).length) out.muscleWeights = { ...weights }
  const parts = explicitPartsOf(ex)
  if (parts) {
    const primaries = canonicalUnique(parts.primary, isLegacy(ex))
    const secondaries = canonicalUnique(parts.secondary, isLegacy(ex)).filter((slug) => !primaries.includes(slug))
    if (primaries.length) out.primaries = primaries
    if (secondaries.length) out.secondaries = secondaries
  }
  if (hasExplicitMuscleMetadata(ex)) out.muscleGroups = [...muscleGroupsOf(ex)]
  // The model version only says something next to something it describes.
  return Object.keys(out).length > 1 ? out : {}
}

/** One line of loadOf: an exercise id, how many sets, and the exercise (or entry) as logged. */
export interface LoadItem {
  id?: string
  sets?: number
  ex?: MuscleSource | null
  exercise?: MuscleSource | null
}
/**
 * A logged entry as the muscle map reads it: its sets, and whatever muscle metadata it carries
 * itself or inline as `exercise` (plan files, older writers).
 */
export type MuscleEntry = MuscleSource & { sets?: readonly SetRow[] | null; exercise?: MuscleSource | null }

/** One absolute rule of levelsOf: at or above `at` (above, when exclusive) is `level`. */
export interface LevelRule {
  at: number
  level: number
  exclusive?: boolean
}

/**
 * Training load per muscle, in "effective sets".
 * `items` is [{ id, sets }] — sets being a count, so a 4×8 bench press weighs four
 * times a single set. Volume in kg is deliberately not used: 100 kg of leg press
 * against 12 kg of lateral raise says nothing about which muscle worked harder.
 */
export function loadOf(items: readonly (LoadItem | null | undefined)[]): MuscleLoad {
  const load: MuscleLoad = {}
  items.forEach((item) => {
    if (!item) return
    const { id, sets } = item
    if (!sets) return
    const historical = item.ex || item.exercise
    const source: MuscleSource | undefined = historical?.muscleWeights
      ? historical
      : (id != null ? EXIDX[id] : undefined) || historical || item
    const m = musclesOf(source)
    for (const [slug, w] of Object.entries(m)) load[slug] = (load[slug] || 0) + w * sets
  })
  return load
}

/**
 * Load for finished workouts (only sets actually ticked off count). `pick` narrows that
 * further — the map can then answer "where did the *hard* sets go", which is a different
 * question from where the sets went: a muscle can lead on volume and still never be trained
 * near failure.
 */
export const loadOfWorkouts = (
  workouts?: readonly (Omit<Workout, 'entries'> & { entries?: readonly MuscleEntry[] | null })[] | null | undefined,
  pick?: ((set: SetRow) => boolean) | null,
): MuscleLoad =>
  loadOf(
    (workouts || []).flatMap((w) =>
      (w.entries || []).map((e) => ({
        id: e.id,
        ex: e.exercise || e,
        sets: (e.sets || []).filter((s) => s.done && !isWarmupRow(s) && (!pick || pick(s))).length,
      })),
    ),
  )

/**
 * Workouts in one existing Muscle balance range, with time injected for deterministic tests.
 *
 * The 7-day range is "this week", not "the last seven days", so it moves with the profile's
 * first weekday — the caller passes it since this takes workouts rather than the whole state.
 */
export function muscleBalanceWindow<W extends Workout>(
  workouts: readonly W[] | null | undefined,
  win: number,
  now: number = Date.now(),
  today: string = todayISO(),
  ws: number = MONDAY,
): W[] {
  return (workouts || []).filter((workout) =>
    win === 0
      ? true
      : win === 7
        ? weekKey(workout.d ?? '', ws) === weekKey(today, ws)
        : workoutAt(workout) > now - win * 86400000,
  )
}

/** Load a routine *would* produce, from its planned set counts. */
export const loadOfRoutine = (
  routine?: Pick<Routine, 'ex'> | null | undefined,
  exercises: Record<string, MuscleSource> = {},
): MuscleLoad =>
  loadOf((routine?.ex || []).map((c: RoutineSlot) => ({ id: c.id, ex: exercises[c.id] || c, sets: c.sets || 1 })))

/**
 * A running session's muscles (#670): `done` from the sets ticked so far, `planned` from every
 * working set on the screen, done or not. Warm-ups count for neither, as in the finished
 * workout's map, so a session that is all ticked shades exactly like its summary.
 */
export function sessionLoad(entries?: readonly MuscleEntry[] | null | undefined): { done: MuscleLoad; planned: MuscleLoad } {
  const of = (pick: (set: SetRow) => boolean): MuscleLoad =>
    loadOf(
      (entries || []).map((e) => ({
        id: e.id,
        ex: e.exercise || e,
        sets: (e.sets || []).filter((s) => !isWarmupRow(s) && pick(s)).length,
      })),
    )
  return { done: of((s) => !!s.done), planned: of(() => true) }
}

/**
 * Shade steps for the live session map. A muscle still to come gets the faintest step (l1); one
 * already worked jumps to l3, so the first set reads as "done" even on a 30px body, and to the
 * full accent (l4) once it has half as many sets as the session's busiest muscle will.
 */
export function sessionLevels({ done, planned }: { done: MuscleLoad; planned: MuscleLoad }): MuscleLevels {
  const max = Math.max(0, ...MUSCLES.map((m) => planned[m] || 0), ...MUSCLES.map((m) => done[m] || 0))
  const lv: MuscleLevels = {}
  MUSCLES.forEach((m) => {
    const d = done[m] || 0
    lv[m] = d > 0 ? (d * 2 >= max ? 4 : 3) : (planned[m] || 0) > 0 ? 1 : 0
  })
  return lv
}

/**
 * Effective sets programmed by the live recurring week; overrides and history are not plans.
 * A floating week or rotation (S.queue, lib/queue.js) is the plan too: each of its sessions once,
 * beside your own weekday routines — the same split the Home streak card tallies (weekTally).
 */
export function loadOfWeeklyPlan(S?: AppState | null): MuscleLoad {
  const routines = new Map((S?.routines || []).map((routine) => [routine.id, routine]))
  const exercises: Record<string, MuscleSource> = Object.fromEntries(
    (S?.customEx || []).map((exercise) => [exercise.id, exercise]),
  )
  const q = queueOf(S)
  const queued = new Set<string>(q ? S?.queue?.ids || [] : [])
  const ids = [
    ...Object.values(S?.week || {})
      .flatMap((value): string[] => (value == null ? [] : Array.isArray(value) ? value : [value]))
      .filter((id) => !queued.has(id)),
    ...(q ? q.ids : []),
  ]
  const load: MuscleLoad = {}
  for (const id of ids) {
    const routine = routines.get(id)
    if (!routine) continue
    for (const [slug, sets] of Object.entries(loadOfRoutine(routine, exercises))) {
      load[slug] = (load[slug] || 0) + sets
    }
  }
  return load
}

/**
 * Shade buckets 0–4 per muscle.
 *
 * With no `thresholds`, levels remain relative to the hardest-worked muscle in the same
 * window. This is the original balance-map behavior. When `thresholds` is supplied, levels
 * use an absolute scale instead: it is an ordered array of `{ at, level, exclusive? }` rules,
 * and the last matching rule wins. An exclusive rule matches values strictly greater than
 * `at`; otherwise the boundary is inclusive. Values below the first matching rule are l0.
 * Absolute rules let recovery views keep fixed semantic bands instead of renormalizing to the
 * strongest muscle on screen.
 */
export function levelsOf(load: MuscleLoad, thresholds?: readonly LevelRule[]): MuscleLevels {
  if (thresholds) {
    const lv: MuscleLevels = {}
    MUSCLES.forEach((m) => {
      const value = Number(load[m] || 0)
      let level = 0
      for (const rule of thresholds) {
        const matches = rule.exclusive ? value > rule.at : value >= rule.at
        if (matches) level = Math.max(0, Math.min(4, rule.level))
      }
      lv[m] = level
    })
    return lv
  }

  const max = Math.max(0, ...MUSCLES.map((m) => load[m] || 0))
  const lv: MuscleLevels = {}
  MUSCLES.forEach((m) => {
    const v = load[m] || 0
    lv[m] = !v ? 0 : max <= 0 ? 0 : Math.max(1, Math.min(4, Math.ceil((v / max) * 4)))
  })
  return lv
}

/** Muscles sorted hardest-worked first; untrained ones last, in body order. */
export function rankOf(load: MuscleLoad): { worked: string[]; missed: string[] } {
  const worked = MUSCLES.filter((m) => (load[m] || 0) > 0).sort(
    (a, b) => (load[b] ?? 0) - (load[a] ?? 0) || MUSCLES.indexOf(a) - MUSCLES.indexOf(b),
  )
  const missed = MUSCLES.filter((m) => !((load[m] ?? 0) > 0))
  return { worked, missed }
}
