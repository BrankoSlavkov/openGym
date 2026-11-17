// Weigh-ins read back week by week (Discord 'Weight'). From one morning to the next, body weight
// moves with water, salt and the last meal by more than it moves in a month, so the number worth
// following is the week's mean — the one a single weigh-in on the card cannot give you.
import { isoOf, weekKey } from './format.js'
import { addWeighIn, dailyValue, readingsOf, readingAt, timeOf } from './weigh-ins.js'
import type { WeighIn } from './domain-types.ts'

type WeekOfWeights = { key: string; n: number; avg: number; entries: WeighIn[]; delta?: number | null }
type DayWeight = { d: string; w: number }
export type WeightRate = { enough: false; n: number } | { enough: true; n: number; perWeek: number; pct: number; mean: number }
type RateGoal = { dir?: string; lo?: unknown; hi?: unknown; by?: string }

/**
 * The weigh-ins grouped into weeks, newest week first. Each week carries its mean, how many
 * weigh-ins it holds, the change of its mean from the week before it that has any (null for the
 * first), and its entries newest first. `ws` is the first day of the week (weekStartOf), so the
 * weeks are the ones the calendar and the week strip show. The stored order is not relied on,
 * and an entry with no day or no weight is skipped rather than averaged in as 0.
 * Returns [{ key, avg, n, delta, entries }], `key` being the iso date the week starts on.
 */
export function weeklyWeights(bodyweight: unknown, ws?: number) {
  const byWeek = new Map<string, WeighIn[]>()
  for (const b of (Array.isArray(bodyweight) ? bodyweight : []) as WeighIn[]) {
    if (!b?.d || !(Number(b.w) > 0)) continue
    const key: string = weekKey(b.d, ws)
    if (!byWeek.has(key)) byWeek.set(key, [])
    byWeek.get(key)?.push(b)
  }
  const weeks: WeekOfWeights[] = [...byWeek.keys()].sort().map(key => {
    const entries = (byWeek.get(key) as WeighIn[]).slice().sort((a, b) => ((a.d as string) < (b.d as string) ? 1 : (a.d as string) > (b.d as string) ? -1 : 0))
    return { key, n: entries.length, avg: entries.reduce((sum: number, b) => sum + Number(b.w), 0) / entries.length, entries }
  })
  weeks.forEach((week, i) => { week.delta = i ? week.avg - (weeks[i - 1] as WeekOfWeights).avg : null })
  return weeks.reverse()
}

// ---- Recent average -------------------------------------------------------------------------
// The mean of the last few days you weighed in, beside the latest weigh-in on the Home card.
// One value per day, and always the day's first reading (the morning's, before food and water
// move it), whatever the "Daily value" setting picks for the charts: ten weigh-ins on one day
// still count once, and as the first of them.
export const RECENT_AVG_DAYS = 5

/**
 * The mean of the first weigh-in of each of the last `n` days that have one. Days with no
 * weigh-in are skipped, not counted as gaps, and the stored order is not relied on.
 * Returns { avg, n, from, to } (`n` the days it averaged, `from`/`to` their iso dates), or null
 * with fewer than two such days, where an average would only repeat the one weigh-in.
 */
export function recentAverage(bodyweight: unknown, n = RECENT_AVG_DAYS) {
  const days = firstOfDays(bodyweight).slice(-Math.max(1, n))
  if (days.length < 2) return null
  return { avg: days.reduce((s, b) => s + b.w, 0) / days.length, n: days.length, from: (days[0] as DayWeight).d, to: (days[days.length - 1] as DayWeight).d }
}

/**
 * The same average drawn as a line: for every weigh-in day, the mean of the first weigh-in of
 * it and the `n - 1` weigh-in days before it. The very first day has nothing to average with
 * and is left out, as recentAverage leaves out a single day. Returns [{ d, avg, n }], oldest first.
 */
export function rollingAverage(bodyweight: unknown, n = RECENT_AVG_DAYS) {
  const days = firstOfDays(bodyweight), size = Math.max(1, n), out: { d: string; avg: number; n: number }[] = []
  for (let i = 1; i < days.length; i++) {
    const win = days.slice(Math.max(0, i - size + 1), i + 1)
    out.push({ d: (days[i] as DayWeight).d, avg: win.reduce((s, b) => s + b.w, 0) / win.length, n: win.length })
  }
  return out
}

// One { d, w } per day with a weigh-in, `w` its first reading, sorted by day.
function firstOfDays(bodyweight: unknown): DayWeight[] {
  return ((Array.isArray(bodyweight) ? bodyweight : []) as WeighIn[])
    .filter(b => b?.d)
    .map(b => ({ d: b.d as string, w: dailyValue(readingsOf(b), 'first') as number }))
    .filter(b => b.w > 0)
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0))
}

/**
 * Where a weigh-in day sits on a time axis. A day with timed weigh-ins (lib/weigh-ins.js) sits
 * at the time of the one its value comes from. Otherwise `t` is when it was typed, which is what
 * a sync merge goes by; for a weigh-in logged for an earlier day that is not on its day, so it is
 * put at noon of the day it is for instead.
 */
export function weighInAt(b: WeighIn): number {
  if (Array.isArray(b?.ins)) {
    const r = readingsOf(b).find((x: { at?: string; w?: unknown }) => x.at && Number(x.w) === Number(b.w))
    return readingAt(b.d, r ? r.at : null)
  }
  const t = Number(b?.t)
  return t > 0 && isoOf(new Date(t)) === b.d ? t : new Date(b.d + 'T12:00:00').getTime()
}

/**
 * A weigh-in logged into the profile's list, the way the check-in before a workout does it: on the
 * day and at the time it was made, beside that day's others (#859), sorted. Used for the Apple
 * Watch's weigh-in (lib/watch-sync.js). `at` is when it was made (ms).
 */
export function logWeighIn(s: unknown, w: unknown, at = Date.now()) {
  const n = Math.round(Number(w) * 10) / 10
  if (!(n > 0)) return false
// weigh-ins.js is JavaScript still: its `at = null` default reads as a null-only type.
  const reading = { d: isoOf(new Date(at)), at: timeOf(at), w: n, t: at }
  return !!addWeighIn(s, reading as unknown as Parameters<typeof addWeighIn>[1])
}

// ---- Weekly rate (#759) ----------------------------------------------------------------------
// How fast the weight moves, for steering a cut or a bulk. Not this week's mean against last
// week's: water and salt swing a morning by more than a lean bulk moves in a week. A straight
// line through every weigh-in of the last three weeks (least squares) lets no one morning flip
// it, and it needs enough of them, spread far enough apart, to say anything at all.
export const RATE_WINDOW_DAYS = 21
export const RATE_MIN_WEIGHINS = 6
export const RATE_MIN_SPAN_DAYS = 10
const DAY = 86400000

/**
 * The trend of the weigh-ins in the `days` up to `now`, in the weigh-ins' own unit per week and
 * in percent of the window's mean weight per week. `{ enough: false, n }` when there are fewer
 * than RATE_MIN_WEIGHINS, or they span less than RATE_MIN_SPAN_DAYS. Each weigh-in sits at noon
 * of its day, so a correction typed later does not move it along the line.
 */
export function weightRate(bodyweight: unknown, { now = Date.now(), days = RATE_WINDOW_DAYS } = {}): WeightRate {
  const from = isoOf(new Date(now - (days - 1) * DAY)), to = isoOf(new Date(now))
  const pts = ((Array.isArray(bodyweight) ? bodyweight : []) as WeighIn[])
    .filter(b => b?.d && b.d >= from && b.d <= to && Number(b.w) > 0)
    .map(b => ({ x: new Date(b.d + 'T12:00:00').getTime() / DAY, y: Number(b.w) }))
  const n = pts.length
  const span = n ? Math.max(...pts.map(p => p.x)) - Math.min(...pts.map(p => p.x)) : 0
  if (n < RATE_MIN_WEIGHINS || span < RATE_MIN_SPAN_DAYS - 0.5) return { enough: false, n }
  const mx = pts.reduce((s, p) => s + p.x, 0) / n, my = pts.reduce((s, p) => s + p.y, 0) / n
  const slope = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / pts.reduce((s, p) => s + (p.x - mx) ** 2, 0)
  const perWeek = slope * 7
  return { enough: true, n, perWeek, pct: perWeek / my * 100, mean: my }
}

/**
 * The corridor a profile aims its rate at (S.rateGoal): `dir` lose, gain or hold, `by` '%' (of
 * body weight) or 'w' (the profile's unit), and `lo`/`hi` as sizes, never signed: "lose 0.5 to 1
 * a week" is { dir: 'lose', lo: 0.5, hi: 1 }. Hold keeps within ±hi. Null when it makes no sense.
 */
export function rateCorridor(goal: RateGoal | null | undefined) {
  if (!goal || !['lose', 'gain', 'hold'].includes(goal.dir as string)) return null
  const lo = Math.abs(Number(goal.lo) || 0), hi = Math.abs(Number(goal.hi) || 0)
  const [a, b] = lo <= hi ? [lo, hi] : [hi, lo]
  if (!(b > 0)) return null
  const by = goal.by === 'w' ? 'w' : '%'
  if (goal.dir === 'hold') return { dir: 'hold', by, min: -b, max: b }
  return goal.dir === 'lose' ? { dir: 'lose', by, min: -b, max: -a } : { dir: 'gain', by, min: a, max: b }
}

/**
 * Where a rate sits against the corridor: 'in', 'fast' (losing or gaining harder than planned),
 * 'slow', or for hold 'off' (drifting out either way). Null without a rate or a corridor.
 */
export function rateStatus(rate: WeightRate | null | undefined, goal: RateGoal | null | undefined) {
  const c = rateCorridor(goal)
  if (!c || !rate?.enough) return null
  const v = c.by === 'w' ? rate.perWeek : rate.pct
  // What the card shows is rounded to two decimals; the verdict goes by the same number.
  const r = Math.round(v * 100) / 100
  if (r >= c.min && r <= c.max) return 'in'
  if (c.dir === 'hold') return 'off'
  if (c.dir === 'lose') return r < c.min ? 'fast' : 'slow'
  return r > c.max ? 'fast' : 'slow'
}
