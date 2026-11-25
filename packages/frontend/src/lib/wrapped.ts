// "Your year in openGym" (v1.4.5): a look back at one calendar year, story by story.
//
// This file is the engine and the calendar, nothing more: what the year holds (yearStats), which
// years can be looked back on (wrappedYears), when the season is on (Dec 1 to Jan 31), whether
// Home shows its card. It reads the profile and stores nothing. The cards in wrapped-cards.ts
// turn the numbers into words, and
// components/Wrapped.jsx shows them. Everything stays on the device: nothing here is sent anywhere.
//
// THE YEAR is the user's own calendar year: a workout belongs to the year of its local day (`d`,
// the date recorded in workoutDay), never the UTC one. A Dec 31 workout
// at 23:30 in Lisbon is 2026 even though it is already 2027 in UTC. Time of day reads `start`
// on this device's clock.
//
// UNITS: every weight in a profile is in its unit (S.unit). Totals are reported in it; the fun
// comparisons work in kg underneath, so a lb profile gets the same blue whales.
import { workoutDay, workoutDuration, sessionVolume, doneUnits } from './history.ts'
import { isWarmupRow } from './workout-model.ts'
import { isAssisted, isCardio } from './exercises.ts'
import { MUSCLES, loadOfWorkouts } from './muscles.ts'
import { isoOf, weekKey, weekStartOf, weekOrder } from './format.ts'
import { LB_KG } from './units.ts'
import type { AppState, WeightUnit, SetRow, Workout, WorkoutEntry } from './domain-types.ts'

const SEASON_FROM = [12, 1] as const // Dec 1, local
const SEASON_TO = [1, 31] as const // to the end of Jan 31: the year just gone stays up a while
// Sessions logged without a clock (imports) have no duration; shorter than this is not a real one.
const MIN_SESSION_MS = 60000

const ISO = /^\d{4}-\d{2}-\d{2}$/
const plusWeek = (iso: string, n = 1) => {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() + 7 * n)
  return isoOf(d)
}

/** The workouts of one local calendar year, oldest first. */
type Profile = AppState | null | undefined
type Year = string | number

export function workoutsOfYear(S: Profile, year: Year) {
  const y = String(year)
  return (Array.isArray(S?.workouts) ? S.workouts : [])
    .filter((w) => w && workoutDay(w)?.slice(0, 4) === y)
    .sort((a, b) => {
      const first = workoutDay(a) ?? ''
      const second = workoutDay(b) ?? ''
      return first < second ? -1 : first > second ? 1 : (Number(a.start) || 0) - (Number(b.start) || 0)
    })
}

/** Every year with at least one workout, newest first. */
export function wrappedYears(S: Profile) {
  const years = new Set<number>()
  for (const w of Array.isArray(S?.workouts) ? S.workouts : []) {
    const day = w && workoutDay(w)
    if (day) years.add(Number(day.slice(0, 4)))
  }
  return [...years].filter((y) => y >= 1970 && y <= 9999).sort((a, b) => b - a)
}

/* ---------- the dev switch ----------
   localStorage og_wrapped_now = '2026-12-01' (or any YYYY-MM-DD) makes the app believe it is that
   day for the season and the Home card, so December can be previewed in
   October. Nothing else in the app reads it. */
export const NOW_KEY = 'og_wrapped_now'
export function wrappedNow(real = new Date()) {
  try {
    const v = localStorage.getItem(NOW_KEY)
    if (v && ISO.test(v)) {
      const d = new Date(v + 'T12:00:00')
      if (!Number.isNaN(d.getTime())) {
        d.setHours(real.getHours(), real.getMinutes(), real.getSeconds())
        return d
      }
    }
  } catch {
    /* no storage: the real clock */
  }
  return real
}

/** The year the season is about on `now` (local): Dec 2026 and Jan 2027 are both 2026. null out of season. */
export function seasonYear(now = new Date()) {
  const m = now.getMonth() + 1
  if (m === SEASON_FROM[0] && now.getDate() >= SEASON_FROM[1]) return now.getFullYear()
  if (m === SEASON_TO[0] && now.getDate() <= SEASON_TO[1]) return now.getFullYear() - 1
  return null
}

/* ---------- what the profile remembers ----------
   S.wrapped = { opened: [2026], dismissed: [2026] } — a setting like any other, so it syncs and a
   sync merge keeps the copy changed last. `opened` and `dismissed` are the years whose Home card is
   done with. S.wrappedBody === false leaves the body-weight card out. */
const yearList = (v: unknown): number[] => (Array.isArray(v) ? v.filter((y): y is number => Number.isInteger(y)) : [])
export const wrappedOf = (S: Profile) => {
  const w = S?.wrapped && typeof S.wrapped === 'object' ? S.wrapped : {}
  return {
    opened: yearList(w.opened),
    dismissed: yearList(w.dismissed),
  }
}
/** S.wrapped with `year` added to one of its lists (opened / dismissed), at most the last 5 years. */
export function withYear(S: Profile, list: keyof ReturnType<typeof wrappedOf>, year: number) {
  const w = wrappedOf(S)
  const next = [...new Set([...w[list], year])].sort((a, b) => a - b).slice(-5)
  return { ...w, [list]: next }
}

/** The year Home's card is about now, or null: in season, with workouts that year, not yet opened or dismissed. */
export function homeCardYear(S: Profile, now = new Date()) {
  const y = seasonYear(now)
  if (y == null) return null
  const w = wrappedOf(S)
  if (w.opened.includes(y) || w.dismissed.includes(y)) return null
  return workoutsOfYear(S, y).length ? y : null
}

/* ---------- the year in numbers ---------- */

// A set's weight as logged (the heavier side of a per-side set, as its row shows it).
const setWeight = (s?: SetRow | null | undefined) => Number(s?.w) || 0
const workSets = (e?: WorkoutEntry | null | undefined) =>
  (Array.isArray(e?.sets) ? e.sets : []).filter((s) => !isWarmupRow(s) && doneUnits(s) > 0)
const entryName = (e: WorkoutEntry & { exercise?: { n?: unknown }; ex?: { n?: unknown } }) =>
  typeof e.exercise?.n === 'string' ? e.exercise.n : typeof e.ex?.n === 'string' ? e.ex.n : null

/** Morning 5–11, midday 11–14, afternoon 14–17, evening 17–21, night 21–5. */
const DAYPARTS = ['morning', 'midday', 'afternoon', 'evening', 'night'] as const
export function daypartOf(hour: number): (typeof DAYPARTS)[number] {
  if (hour >= 5 && hour < 11) return 'morning'
  if (hour >= 11 && hour < 14) return 'midday'
  if (hour >= 14 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 21) return 'evening'
  return 'night'
}

const LEGS = ['quadriceps', 'hamstring', 'gluteal', 'calves', 'adductors']
const UPPER = [
  'chest',
  'front-delts',
  'side-delts',
  'rear-delts',
  'biceps',
  'triceps',
  'trapezius',
  'lats',
  'upper-back',
  'forearm',
]

/**
 * Everything the cards say about `year`, or null when it has no workout. Weights in the profile's
 * unit (`unit`), times in ms. Ties are settled the same way every time:
 *   top exercise   more sets, then more volume, then the id
 *   top muscle     more load, then the map's own order
 *   favourite day  more workouts, then earlier in the profile's week
 *   time of day    more workouts, then morning before night
 *   best month     more workouts, then more volume, then the earlier month
 */
type ExerciseTotal = { sets: number; vol: number; name: string | null }
export type YearStats = NonNullable<ReturnType<typeof yearStats>>

export function yearStats(S: Profile, year: Year) {
  const ws = workoutsOfYear(S, year)
  if (!ws.length) return null
  const unit: WeightUnit = S?.unit === 'lb' ? 'lb' : 'kg'
  const wkStart = weekStartOf(S)

  let ms = 0,
    timed = 0,
    volume = 0,
    sets = 0,
    prs = 0
  const days = new Set<string>()
  const perEx = new Map<string, ExerciseTotal>() // id -> { sets, vol, name }
  const byWeekday: number[] = Array(7).fill(0)
  const byPart = { morning: 0, midday: 0, afternoon: 0, evening: 0, night: 0 }
  const months = Array.from({ length: 12 }, () => ({ n: 0, vol: 0 }))
  let cardioSets = 0,
    early = 0,
    late = 0,
    weekend = 0

  for (const w of ws) {
    const day = workoutDay(w)
    if (!day) continue
    days.add(day)
    const d = new Date(day + 'T12:00:00')
    const weekday = d.getDay()
    byWeekday[weekday] = (byWeekday[weekday] ?? 0) + 1
    if (weekday === 0 || weekday === 6) weekend++
    const vol = sessionVolume(w, S)
    volume += vol
    const month = months[d.getMonth()]
    if (month) {
      month.n++
      month.vol += vol
    }
    const dur = workoutDuration(w)
    if (dur >= MIN_SESSION_MS && Number.isFinite(Number(w.start))) {
      ms += dur
      timed++
      const h = new Date(Number(w.start)).getHours()
      byPart[daypartOf(h)]++
      if (h >= 4 && h < 9) early++
      if (h >= 20 || h < 4) late++
    }
    prs += new Set(Array.isArray(w.prs) ? w.prs.filter((id) => typeof id === 'string') : []).size
    for (const e of Array.isArray(w.entries) ? w.entries : []) {
      if (!e || typeof e.id !== 'string') continue
      const done = workSets(e)
      const n = done.reduce((m, s) => m + doneUnits(s), 0)
      if (!n) continue
      sets += n
      if (isCardio(e.id)) cardioSets += n
      const cur = perEx.get(e.id) || { sets: 0, vol: 0, name: null }
      cur.sets += n
      cur.vol += done.reduce((v, s) => v + setWeight(s) * (Number(s.r) || 0), 0)
      cur.name = cur.name || entryName(e)
      perEx.set(e.id, cur)
    }
  }

  // Top exercise by sets.
  let topEx: (ExerciseTotal & { id: string }) | null = null
  for (const [id, v] of perEx) {
    if (
      !topEx ||
      v.sets > topEx.sets ||
      (v.sets === topEx.sets && (v.vol > topEx.vol || (v.vol === topEx.vol && id < topEx.id)))
    )
      topEx = { id, ...v }
  }
  // Top muscle by load (effective sets, lib/muscles.js).
  const load = loadOfWorkouts(ws)
  let topMuscle: string | null = null
  let total = 0
  for (const m of MUSCLES) {
    const v = load[m] || 0
    total += v
    if (v > 0 && (!topMuscle || v > (load[topMuscle] ?? 0))) topMuscle = m
  }
  const share = (list: readonly string[]) => (total > 0 ? list.reduce((n, m) => n + (load[m] || 0), 0) / total : 0)

  // Favourite weekday, in the profile's week order on a tie.
  let favDay: { day: number; n: number } | null = null
  for (const day of weekOrder(wkStart)) {
    const n = byWeekday[day] ?? 0
    if (n > 0 && (!favDay || n > favDay.n)) favDay = { day, n }
  }
  let daypart: (typeof DAYPARTS)[number] | null = null
  for (const p of DAYPARTS) if (byPart[p] > 0 && (!daypart || byPart[p] > byPart[daypart])) daypart = p
  let bestMonth: { month: number; n: number; vol: number } | null = null
  for (const [month, { n, vol }] of months.entries()) {
    if (n > 0 && (!bestMonth || n > bestMonth.n || (n === bestMonth.n && vol > bestMonth.vol)))
      bestMonth = { month, n, vol }
  }

  return {
    year: Number(year),
    unit,
    workouts: ws.length,
    days: days.size,
    perWeek: ws.length / weeksIn(year, ws),
    ms,
    timed,
    avgMs: timed ? ms / timed : 0,
    volume,
    volumeKg: unit === 'lb' ? volume * LB_KG : volume,
    sets,
    streak: longestStreak(ws, wkStart),
    topExercise: topEx ? { id: topEx.id, sets: topEx.sets, name: topEx.name } : null,
    topMuscle: topMuscle ? { id: topMuscle, share: (load[topMuscle] ?? 0) / total } : null,
    load,
    distinctExercises: perEx.size,
    prs,
    biggestPr: biggestPr(S, year, ws),
    favDay,
    daypart: daypart ? { part: daypart, n: byPart[daypart] } : null,
    bestMonth,
    months: months.map((m) => m.n),
    body: bodyChange(S, year),
    shares: {
      legs: share(LEGS),
      upper: share(UPPER),
      cardio: sets ? cardioSets / sets : 0,
      early: timed ? early / timed : 0,
      late: timed ? late / timed : 0,
      weekend: weekend / ws.length,
    },
    first: workoutDay(ws[0]),
  }
}

// The weeks the year has had so far: all 52-and-a-bit of a year gone by, up to the last
// workout's week for the year in progress (a profile that started in October is not averaged
// over January to September either: from its first workout's week).
function weeksIn(year: Year, ws: readonly Workout[]) {
  const first = new Date(workoutDay(ws[0]) + 'T12:00:00')
  const lastDay = new Date(
    Math.min(
      new Date(Number(year), 11, 31, 12).getTime(),
      Math.max(Date.now(), new Date(workoutDay(ws.at(-1)) + 'T12:00:00').getTime()),
    ),
  )
  return Math.max(1, Math.round((lastDay.getTime() - first.getTime()) / (7 * 86400000)) + 1)
}

/** The longest run of weeks in a row with a workout, inside the year: { weeks, from, to } (week keys). */
export function longestStreak(ws: readonly Workout[], wkStart: number) {
  const keys = [
    ...new Set(
      ws
        .map(workoutDay)
        .filter((day) => day !== null)
        .map((day) => weekKey(day, wkStart)),
    ),
  ].sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))
  let best: { weeks: number; from: string | null; to: string | null } = { weeks: 0, from: null, to: null }
  let run = 0,
    from: string | null = null,
    prev: string | null = null
  for (const k of keys) {
    if (prev && plusWeek(prev) === k) run++
    else {
      run = 1
      from = k
    }
    if (run > best.weeks) best = { weeks: run, from, to: k }
    prev = k
  }
  return best
}

/**
 * The biggest new best of the year. For a lift that had a best before the year, the one that grew
 * the most past it (weight gained, in the profile's unit); for a profile whose history starts this
 * year, the heaviest lift that set a record. Assisted lifts (less help is better) are counted as
 * records but never picked: "+10 kg" on an assisted pull-up would read the wrong way round.
 * null when the year set no record.
 */
export function biggestPr(S: Profile, year: Year, ws: readonly Workout[] = workoutsOfYear(S, year)) {
  const recorded = new Map<string, { w: number; d: string | null }>() // id -> { w, d }
  for (const w of ws) {
    for (const id of Array.isArray(w.prs) ? w.prs : []) {
      if (typeof id !== 'string' || isAssisted(id)) continue
      const top = Math.max(
        0,
        ...(w.entries || []).filter((e) => e?.id === id).flatMap((e) => workSets(e).map(setWeight)),
      )
      if (top > 0 && top >= (recorded.get(id)?.w || 0)) recorded.set(id, { w: top, d: workoutDay(w) })
    }
  }
  if (!recorded.size) return null
  const start = String(year) + '-01-01'
  const before = new Map<string, number>()
  for (const w of Array.isArray(S?.workouts) ? S.workouts : []) {
    const day = w && workoutDay(w)
    if (!day || day >= start) continue
    for (const e of w.entries || []) {
      if (!e?.id || !recorded.has(e.id)) continue
      const top = Math.max(0, ...workSets(e).map(setWeight))
      if (top > (before.get(e.id) || 0)) before.set(e.id, top)
    }
  }
  let pick: { id: string; w: number; d: string | null; gain: number | null; prev: number | null } | null = null
  for (const [id, r] of recorded) {
    const prev = before.get(id) || 0
    const gain = prev > 0 ? r.w - prev : null
    const c = { id, w: r.w, d: r.d, gain, prev: prev || null }
    if (!pick) {
      pick = c
      continue
    }
    // A grown record beats a first one; among grown ones the most gained; else the heaviest.
    const a = c.gain != null && c.gain > 0,
      b = pick.gain != null && pick.gain > 0
    if (a !== b) {
      if (a) pick = c
      continue
    }
    const ka = a ? (c.gain ?? c.w) : c.w,
      kb = b ? (pick.gain ?? pick.w) : pick.w
    if (ka > kb || (ka === kb && (c.w > pick.w || (c.w === pick.w && id < pick.id)))) pick = c
  }
  return pick
}

/** First and last weigh-in of the year: { from, to, delta, n }, or null with fewer than two or the card switched off. */
export function bodyChange(S: Profile, year: Year) {
  if (S?.wrappedBody === false) return null
  const y = String(year)
  const list = (Array.isArray(S?.bodyweight) ? S.bodyweight : [])
    .filter((b) => b && typeof b.d === 'string' && ISO.test(b.d) && b.d.slice(0, 4) === y && Number(b.w) > 0)
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (Number(a.t) || 0) - (Number(b.t) || 0)))
  const first = list[0]
  const last = list.at(-1)
  if (list.length < 2 || !first || !last) return null
  const from = Number(first.w)
  const to = Number(last.w)
  return { from, to, delta: to - from, n: list.length, fromDay: first.d, toDay: last.d }
}

/* ---------- fun with numbers ---------- */

// What a year of lifting weighs, in things. Masses in kg, rounded the way a pub quiz would.
const CAT = { key: 'cat', kg: 4.5 } as const
const THINGS = [
  { key: 'eiffel', kg: 7300000 }, // the Eiffel Tower's iron
  { key: 'iss', kg: 420000 }, // the International Space Station
  { key: 'whale', kg: 150000 }, // a blue whale
  { key: 'trex', kg: 8000 }, // a Tyrannosaurus rex
  { key: 'elephant', kg: 6000 }, // an African elephant
  { key: 'car', kg: 1500 }, // a family car
  { key: 'piano', kg: 480 }, // a concert grand piano
  { key: 'panda', kg: 100 }, // a giant panda
  CAT,
] as const

/**
 * The comparison for `kg` lifted: the biggest thing it comes to at least two of ("3.2 blue
 * whales" reads better than "1.1 space stations"), else the biggest it comes to one of, else
 * cats. { key, count } with count rounded to one decimal under 10 and to whole ones above; null
 * for nothing lifted.
 */
export function comparisonFor(kg: number) {
  if (!(kg > 0)) return null
  const pick = THINGS.find((x) => kg / x.kg >= 2) || THINGS.find((x) => kg / x.kg >= 1) || CAT
  const raw = kg / pick.kg
  const count = raw < 10 ? Math.round(raw * 10) / 10 : Math.round(raw)
  return { key: pick.key, count }
}

/**
 * A personality from the year's patterns, the first rule that fits (so the order is the
 * priority). Every label is a compliment: a light year is "Steady and sure", never a lazy one.
 */

type PersonalityStats = Pick<YearStats, 'timed' | 'avgMs' | 'workouts' | 'prs' | 'distinctExercises' | 'shares'> & {
  streak: Pick<YearStats['streak'], 'weeks'>
  topMuscle: Pick<NonNullable<YearStats['topMuscle']>, 'id'> | null
}

export function personalityOf(st?: PersonalityStats | null) {
  if (!st) return 'steady'
  const enough = st.timed >= 5
  if (enough && st.shares.early >= 0.4) return 'early'
  if (enough && st.shares.late >= 0.4) return 'night'
  if (st.shares.legs >= 0.35 && LEGS.includes(st.topMuscle?.id ?? '')) return 'legs'
  if (st.streak.weeks >= 12) return 'streak'
  if (st.prs >= 20) return 'records'
  if (st.workouts >= 5 && st.shares.weekend >= 0.5) return 'weekend'
  if (st.shares.cardio >= 0.4) return 'cardio'
  if (enough && st.avgMs >= 75 * 60000) return 'marathon'
  if (enough && st.avgMs > 0 && st.avgMs <= 35 * 60000) return 'quick'
  if (st.distinctExercises >= 40) return 'explorer'
  if (st.shares.upper >= 0.6) return 'upper'
  return 'steady'
}
