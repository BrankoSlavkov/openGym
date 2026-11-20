// Weekly cardio goals (1.4.5, owner): as many as the profile wants, each one an activity and a unit.
//
//   S.cardioGoals = [{ kind: 'any' | 'run' | 'ride' | …, unit: 'min' | 'km' | 'n', v }, …]
//
// `v` is minutes, kilometres (always km, swimming too: the sheet shows m or yd) or sessions a week.
// One goal per kind and unit; the first one is the big one on the card.
//
// The "any cardio, minutes" goal is still S.cardioGoal, the number it was before 1.4.5, so a profile
// that set 150 keeps it and an older app on another device keeps reading and writing it. The list
// holds where that goal sits, the number lives in cardioGoal: set there, it shows; 0 there, it is
// gone. withCardioGoals writes both every time.
//
// What counts for an activity: a cardio exercise by its name (the catalogue's or your own) and its
// equipment, and an activity (lib/activities.ts, logged by hand)
// by its sport. Everything that is cardio counts for "any". Pure, from the profile.
import { isWarmupRow } from './workout-model.ts'
import { cardioMinOf } from './challenges.ts'
import { doneUnits, workoutDay } from './history.ts'
import { isCardio, exerciseOf } from './exercises.ts'
import { kindOfName } from './cardio-kind.ts'
import type { CardioKind } from './cardio-kind.ts'
import type { AppState, CardioGoal, Sport, WorkoutEntry } from './domain-types.ts'
import type { ExerciseLike } from './exercises.ts'
export { kindOfName }
import { activitiesOf } from './activities.ts'
import { distanceKmOf, distUnitOf } from './distance.ts'
import { weekKey, weekStartOf, todayISO, isoOf } from './format.ts'

export type GoalKind = CardioKind | 'any'
export type GoalUnit = CardioGoal['unit']
export type ShownUnit = GoalUnit | 'mi' | 'm' | 'yd'
export type ValidGoal = Omit<CardioGoal, 'kind'> & { kind: GoalKind }
type Totals = Record<GoalUnit, number>
type ByKind = Partial<Record<GoalKind, Totals>>
export type WeekTotals = { week: string; by: ByKind }
type Profile = AppState | null | undefined

export const CARDIO_KINDS: readonly GoalKind[] = [
  'any',
  'run',
  'ride',
  'swim',
  'walk',
  'hike',
  'row',
  'elliptical',
  'stairs',
  'rope',
  'ski',
]
export const KIND_LABEL = {
  any: 'Any cardio',
  run: 'Run',
  ride: 'Ride',
  swim: 'Swim',
  walk: 'Walk',
  hike: 'Hike',
  row: 'Rowing',
  elliptical: 'Elliptical',
  stairs: 'Stair climber',
  rope: 'Jump rope',
  ski: 'Skiing',
}
export const KIND_ICON = {
  any: 'heart',
  run: 'figureRun',
  ride: 'bike',
  swim: 'swim',
  walk: 'person',
  hike: 'tree',
  row: 'arm',
  elliptical: 'machine',
  stairs: 'stairs',
  rope: 'timer',
  ski: 'snowflake',
}
const GOAL_UNITS: readonly GoalUnit[] = ['min', 'km', 'n']
// A distance means nothing summed over a swim and a ride, or for stairs and a rope.
const NO_DISTANCE = new Set(['any', 'stairs', 'rope'])
export const unitsOf = (kind: string): readonly GoalUnit[] => (NO_DISTANCE.has(kind) ? ['min', 'n'] : GOAL_UNITS)
export const GOAL_MAX = { min: 3000, km: 2000, n: 50 }
export const GOALS_MAX = 12
// What health advice keeps naming, and the first number the sheet offers.
const SUGGESTED_MIN = 150

/* ---------------------------------------------------------------- activity ---- */

// A name to a kind lives in lib/cardio-kind.js (a leaf, so lib/history.js can ask it too).
const exOf = (S: Profile, id?: string): ExerciseLike | null =>
  (Array.isArray(S?.customEx) ? S.customEx.find((c) => c && c.id === id) : null) || exerciseOf(id) || null

/** The kind a logged entry is, from its exercise: null when it is not one of the kinds. */
export function kindOfEntry(e: WorkoutEntry | null | undefined, S: Profile) {
  const ex = exOf(S, e?.id)
  if (!ex) return null
  const savedName = 'name' in ex ? ex.name : null
  const oldName = '_name' in ex ? ex._name : null
  return kindOfName(ex.n || savedName || oldName, ex.eq)
}

// Sport from lib/activities.js. Any sport that keeps you moving is cardio; yoga, climbing and
// "other" are not counted at all.
const SPORT_KIND: Partial<Record<Sport, GoalKind>> = {
  run: 'run',
  ride: 'ride',
  swim: 'swim',
  hike: 'hike',
  row: 'row',
  ski: 'ski',
  football: 'any',
  racket: 'any',
  ball: 'any',
  dance: 'any',
  fight: 'any',
}
export const kindOfSport = (sport: Sport) => SPORT_KIND[sport] || null

/** One entry's cardio: { min, km }, both 0 for an entry that is no cardio. */
function entryCardio(e: WorkoutEntry | null | undefined) {
  const cardio = isCardio(e?.id)
  let km = 0
  for (const s of Array.isArray(e?.sets) ? e.sets : []) {
    if (!s || isWarmupRow(s) || !doneUnits(s)) continue
    km += distanceKmOf(s)
    if (cardio && !(Number(s.km) > 0) && Number(s.m) > 0) km += Number(s.m) / 1000
  }
  return { min: cardioMinOf(e), km }
}

/* ---------------------------------------------------------------- the sums ---- */

const blank = (): Totals => ({ min: 0, km: 0, n: 0 })

/**
 * Per week, oldest first, `weeks` of them ending with the current one (the profile's first day of
 * the week): [{ week, by: { any: { min, km, n }, run: {…}, … } }]. `n` counts sessions: a workout
 * with one of the kind in it, or an activity.
 */
export function cardioWeekTotals(S: Profile, { weeks = 8, today = todayISO() } = {}): WeekTotals[] {
  const ws = weekStartOf(S)
  const now = weekKey(today, ws)
  const d = new Date(now + 'T12:00:00')
  const keys: string[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const x = new Date(d)
    x.setDate(d.getDate() - i * 7)
    keys.push(isoOf(x))
  }
  const totals: WeekTotals[] = keys.map((week) => ({ week, by: {} }))
  const per = new Map(totals.map(({ week, by }) => [week, by]))
  const add = (by: ByKind, kind: GoalKind, min: number, km: number, n: number) => {
    const o = by[kind] || (by[kind] = blank())
    o.min += min
    o.km += km
    o.n += n
  }
  for (const w of Array.isArray(S?.workouts) ? S.workouts : []) {
    const day = workoutDay(w)
    const by = day && per.get(weekKey(day, ws))
    if (!by) continue
    const seen = new Set()
    for (const e of Array.isArray(w.entries) ? w.entries : []) {
      const { min, km } = entryCardio(e)
      if (!(min > 0) && !(km > 0)) continue
      for (const kind of ['any', kindOfEntry(e, S)] as const) {
        if (!kind) continue
        add(by, kind, min, km, seen.has(kind) ? 0 : 1)
        seen.add(kind)
      }
    }
  }
  for (const a of activitiesOf(S)) {
    const kind = kindOfSport(a.sport)
    const by = kind && per.get(weekKey(a.d, ws))
    if (!by) continue
    add(by, 'any', a.min, a.km || 0, 1)
    if (kind !== 'any') add(by, kind, a.min, a.km || 0, 1)
  }
  return totals
}

/** What a goal has reached in one week of cardioWeekTotals. */
export const goalValue = (wk: WeekTotals | null | undefined, goal: Pick<ValidGoal, 'kind' | 'unit'>) =>
  Number(wk?.by[goal.kind]?.[goal.unit]) || 0

/* ---------------------------------------------------------------- the goals ---- */

const legacyOf = (S: Profile) => {
  const n = Math.round(Number(S?.cardioGoal))
  return Number.isFinite(n) && n > 0 && n <= GOAL_MAX.min ? n : 0
}
const isAnyMin = (g: CardioGoal) => g.kind === 'any' && g.unit === 'min'
const roundV = (unit: GoalUnit, v: number) => (unit === 'km' ? Math.round(v * 1000) / 1000 : Math.round(v))

/** One stored goal read back, or null for a broken one. */
export function readGoal(g: unknown): ValidGoal | null {
  if (!g || typeof g !== 'object' || !('kind' in g) || !('unit' in g) || !('v' in g)) return null
  const kind = CARDIO_KINDS.find((kind) => kind === g.kind)
  const unit = kind && unitsOf(kind).find((unit) => unit === g.unit)
  if (!kind || !unit) return null
  const v = roundV(unit, Number(g.v))
  if (!Number.isFinite(v) || v <= 0 || v > GOAL_MAX[unit]) return null
  return { kind, unit, v }
}

/** The profile's goals, the big one first: S.cardioGoals read back with S.cardioGoal folded in. */
export function cardioGoalsOf(S: Profile): ValidGoal[] {
  const out: ValidGoal[] = []
  const seen = new Set()
  for (const g of Array.isArray(S?.cardioGoals) ? S.cardioGoals : []) {
    const r = readGoal(g)
    if (!r) continue
    const key = r.kind + '|' + r.unit
    if (seen.has(key) || out.length >= GOALS_MAX) continue
    seen.add(key)
    out.push(r)
  }
  const legacy = legacyOf(S)
  const i = out.findIndex(isAnyMin)
  if (legacy && i >= 0) out[i] = { kind: 'any', unit: 'min', v: legacy }
  else if (legacy) out.unshift({ kind: 'any', unit: 'min', v: legacy })
  else if (i >= 0) out.splice(i, 1)
  return out
}

/** Writes `goals` into S (mutates it): the list, and the any-minutes goal as S.cardioGoal (0: none). */
export function withCardioGoals<T extends AppState>(S: T, goals: unknown): T {
  const clean: ValidGoal[] = []
  const seen = new Set()
  for (const g of Array.isArray(goals) ? goals : []) {
    const r = readGoal(g)
    if (!r) continue
    const key = r.kind + '|' + r.unit
    if (seen.has(key) || clean.length >= GOALS_MAX) continue
    seen.add(key)
    clean.push(r)
  }
  S.cardioGoals = clean
  S.cardioGoal = clean.find(isAnyMin)?.v || 0
  return S
}

/* --------------------------------------------------------------- on screen ---- */

const M_PER_YD = 0.9144

/** The unit a goal shows in: 'min', 'n', 'km' or 'mi', and 'm' or 'yd' for a swim. */
export function shownUnit(goal: CardioGoal, S: Profile): ShownUnit {
  if (goal.unit !== 'km') return goal.unit
  const mi = distUnitOf(S) === 'mi'
  return goal.kind === 'swim' ? (mi ? 'yd' : 'm') : mi ? 'mi' : 'km'
}

/** Stored to shown: km to km, mi, m or yd; minutes and sessions as they are. */
export function toShown(v: unknown, unit: ShownUnit) {
  const n = Number(v) || 0
  if (unit === 'mi') return Math.round((n / 1.609344) * 10) / 10
  if (unit === 'km') return Math.round(n * 10) / 10
  if (unit === 'm') return Math.round(n * 1000)
  if (unit === 'yd') return Math.round((n * 1000) / M_PER_YD)
  return Math.round(n)
}
/** Shown back to stored. */
export function fromShown(v: unknown, unit: ShownUnit) {
  const n = Number(v) || 0
  if (unit === 'mi') return Math.round(n * 1.609344 * 1000) / 1000
  if (unit === 'm') return n / 1000
  if (unit === 'yd') return Math.round(n * M_PER_YD) / 1000
  return n
}

// The stepper's step, and the first number a new goal gets, in its shown unit.
export const STEP = { min: 15, n: 1, km: 1, mi: 1, m: 250, yd: 250 }
const START_DIST: Record<'km' | 'mi', Partial<Record<GoalKind, number>>> = {
  km: { run: 10, ride: 50, walk: 15, hike: 10, row: 10, elliptical: 10, ski: 20 },
  mi: { run: 6, ride: 30, walk: 10, hike: 6, row: 6, elliptical: 6, ski: 12 },
}
/** The number a new goal of this kind starts at, in `unit` (shownUnit). */
export function suggestedShown(kind: GoalKind, unit: ShownUnit) {
  if (unit === 'min') return kind === 'any' ? SUGGESTED_MIN : 60
  if (unit === 'n') return 3
  if (unit === 'm' || unit === 'yd') return 1000
  return START_DIST[unit]?.[kind] || 10
}
