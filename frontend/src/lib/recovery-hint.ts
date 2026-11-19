// The recovery hint on Home: the friendly reverse of the missed-workout nudge (lib/nudge.js).
// Where the nudge says "you skipped", this says what has rested and what has not, read off the
// same fatigue model the Stats muscle map shows (lib/recovery.js fatigueOf). One hint at a time,
// never more than one line of advice, and never a "don't train":
//
//   - a session running, or today's already logged: nothing (you are on it, or done).
//   - a planned rest day: only ever calm. When the legs or the upper body are still recovering,
//     it says the rest comes at a good time; otherwise nothing.
//   - a planned day whose routines lean on a region still marked fatigued (3 or more sets for its
//     main muscles): go a bit lighter, or swap the session (the day's override sheet).
//   - a planned day that brings back a main muscle group left alone 7+ days: a nod that today's
//     plan covers it.
//   - no plan for today and none to follow (freestyle): the region still recovering, and the
//     other one as the idea for today; else the main group left alone longest, once it is 7+ days.
//
// "Fatigued" is the map's own band (above 0.5, lib/recovery-view.js fatigueStateOf); the
// "recovering" band below it is normal training and says nothing. Only people who train get a
// hint: three workouts in the last 30 days, so a new profile is not told its back is neglected.
// The card can be put away for the day (S.recoveryHintDay) and switched off (S.recoveryHint).
import { loadOfWorkouts, loadOfRoutine } from './muscles.ts'
import { workoutAt, effectiveRoutines } from './history.ts'
import { DAYN, fmtDate, todayISO } from './format.ts'
import { activityStimuli } from './activities.ts'
import type { AppState, ISODate, Workout } from './domain-types.ts'
import type { MuscleLoad } from './muscles.ts'

/** The two regions the hint talks about. */
export type HintRegion = 'legs' | 'upper'
/** The groups a "left alone" hint names. */
export type HintGroup = 'legs' | 'back' | 'chest' | 'shoulders'

/** Today's recovery hint (recoveryHint); see there for the kinds. */
export type RecoveryHint =
  | { kind: 'rest'; region: HintRegion; day: ISODate | null }
  | { kind: 'lighter'; region: HintRegion; day: ISODate | null; routine: string }
  | { kind: 'split'; region: HintRegion; day: ISODate | null }
  | { kind: 'covered'; group: HintGroup; days: number }
  | { kind: 'neglect'; group: HintGroup; days: number }

/** recoveryHint's clock and the fatigue map for that moment. */
export interface RecoveryHintOptions {
  now?: number
  today?: ISODate
  fatigue?: MuscleLoad
}

const DAY = 86400000
export const HINT_NEGLECT_DAYS = 7
// A group counts as "your" training once it had work in this window; older is a choice.
const HINT_HABIT_DAYS = 60
const HINT_MIN_RECENT_WORKOUTS = 3
// Planned sets on a region's main muscles that make a session lean on it.
const HINT_HEAVY_SETS = 3
const FATIGUED = 0.5

// The two regions the hint talks about, by their main muscles.
const REGIONS: Record<HintRegion, string[]> = {
  legs: ['quadriceps', 'hamstring', 'gluteal'],
  upper: ['chest', 'lats', 'upper-back', 'front-delts', 'side-delts', 'rear-delts'],
}
// The groups a "left alone" hint names, most important first on a tie.
const GROUPS: Record<HintGroup, string[]> = {
  legs: ['quadriceps', 'hamstring', 'gluteal'],
  back: ['lats', 'upper-back'],
  chest: ['chest'],
  shoulders: ['front-delts', 'side-delts', 'rear-delts'],
}

const iso = (ms: number): ISODate => {
  const x = new Date(ms)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
const daysBetween = (a: ISODate, b: ISODate): number =>
  Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / DAY)

/** When each muscle last had a real set of work (one effective set or more): slug → ms. */
export function lastWorked(workouts: readonly Workout[] | null | undefined): Record<string, number> {
  const out: Record<string, number> = {}
  for (const w of workouts || []) {
    const at = workoutAt(w)
    if (!Number.isFinite(at)) continue
    const load = loadOfWorkouts([w])
    for (const [slug, v] of Object.entries(load)) if (v >= 1 && !((out[slug] ?? -Infinity) >= at)) out[slug] = at
  }
  return out
}

const regionFatigued = (fatigue: MuscleLoad | null | undefined, r: HintRegion): boolean => REGIONS[r].some((m) => (Number(fatigue?.[m]) || 0) > FATIGUED)
const regionSets = (load: MuscleLoad | null | undefined, r: HintRegion): number => REGIONS[r].reduce((s, m) => s + (Number(load?.[m]) || 0), 0)

/**
 * The hint for today, or null. `fatigue` is fatigueOf's map for `now`; `today` the local day.
 * Returns { kind, region?, group?, day?, days?, routine? } where `kind` is one of
 *   'rest'     a planned rest day while `region` recovers (`day`: when it was worked last)
 *   'lighter'  today's plan leans on `region`, which is still recovering (`day`, `routine`)
 *   'split'    freestyle: `region` recovering, the other one is the idea (`day`)
 *   'covered'  today's plan brings back `group`, left alone `days` days
 *   'neglect'  freestyle: `group` left alone `days` days
 */
export function recoveryHint(
  S: AppState | null | undefined,
  { now = Date.now(), today = iso(now), fatigue = {} }: RecoveryHintOptions = {},
): RecoveryHint | null {
  if (!S || S.recoveryHint === false || S.recoveryHintDay === today || S.active) return null
  const workouts = Array.isArray(S.workouts) ? S.workouts : []
  if (workouts.some((w) => w?.d === today)) return null
  const recent = workouts.filter((w) => {
    const at = workoutAt(w)
    return at > now - 30 * DAY && at <= now
  })
  if (recent.length < HINT_MIN_RECENT_WORKOUTS) return null
  const last = lastWorked(workouts)
  // A run or a match (lib/activities.js) worked the muscles it leans on: no "legs neglected" the day
  // after football.
  for (const a of activityStimuli(S, now)) {
    for (const [m, v] of Object.entries(a.sets)) if (v >= 1 && a.timestamp > (last[m] || 0)) last[m] = a.timestamp
  }
  const lastDay = (slugs: readonly string[]): ISODate | null => {
    const at = Math.max(...slugs.map((m) => last[m] || 0))
    return at > 0 ? iso(at) : null
  }
  const recovering = (Object.keys(REGIONS) as HintRegion[]).filter((r) => regionFatigued(fatigue, r))
  // A group left alone: worked within the habit window, not for 7+ days. The longest gap first.
  const neglected = (Object.entries(GROUPS) as [HintGroup, string[]][])
    .map(([group, slugs]) => {
      const at = Math.max(...slugs.map((m) => last[m] || 0))
      return { group, at, days: at > 0 ? daysBetween(iso(at), today) : null }
    })
    .filter((g): g is { group: HintGroup; at: number; days: number } => g.at > now - HINT_HABIT_DAYS * DAY && g.days !== null && g.days >= HINT_NEGLECT_DAYS)
    .sort((a, b) => b.days - a.days)

  const routines = effectiveRoutines(S, today).filter((r) => (r?.ex || []).length)
  const hasPlan =
    Object.values(S.week || {}).some((v) => (v == null ? [] : Array.isArray(v) ? v : [v]).length) ||
    !!(S.queue?.ids || []).length
  const restDay = !routines.length && (hasPlan || S.dayPlan?.[today] === 'rest')

  if (restDay) {
    const region = recovering[0]
    return region ? { kind: 'rest', region, day: lastDay(REGIONS[region]) } : null
  }
  if (routines.length) {
    const load = loadOfRoutine({ ex: routines.flatMap((r) => r.ex || []) })
    const heavy = recovering
      .filter((r) => regionSets(load, r) >= HINT_HEAVY_SETS)
      .sort((a, b) => regionSets(load, b) - regionSets(load, a))
    const top = heavy[0]
    if (top)
      return {
        kind: 'lighter',
        region: top,
        day: lastDay(REGIONS[top]),
        routine: routines.map((r) => r.name).join(' + '),
      }
    const covered = neglected.find((g) => GROUPS[g.group].some((m) => (Number(load[m]) || 0) >= 1))
    return covered ? { kind: 'covered', group: covered.group, days: covered.days } : null
  }
  // Freestyle: nothing planned for today and no plan to follow.
  const only = recovering[0]
  if (recovering.length === 1 && only) return { kind: 'split', region: only, day: lastDay(REGIONS[only]) }
  if (recovering.length) return null
  const longest = neglected[0]
  return longest ? { kind: 'neglect', group: longest.group, days: longest.days } : null
}

// ---- Words ---------------------------------------------------------------------------------

// "from Tuesday": the day a region was worked last, as a weekday within the week, else a date.
export function hintDay(day: ISODate | null | undefined, today: ISODate = todayISO()): string {
  if (!day) return ''
  const n = Math.round((new Date(today + 'T12:00:00').getTime() - new Date(day + 'T12:00:00').getTime()) / 86400000)
  if (n === 1) return 'yesterday'
  if (n > 1 && n < 7) return DAYN[new Date(day + 'T12:00:00').getDay()] ?? ''
  return fmtDate(day)
}

const regionLine = (region: HintRegion, day: string): string =>
  region === 'legs' ? `Your legs are still recovering from ${day}.` : `Your upper body is still recovering from ${day}.`

const groupLine = (group: HintGroup, days: number): string =>
  group === 'legs'
    ? `Your legs haven’t had any work in ${days} days.`
    : group === 'back'
      ? `Your back hasn’t had any work in ${days} days.`
      : group === 'chest'
        ? `Your chest hasn’t had any work in ${days} days.`
        : `Your shoulders haven’t had any work in ${days} days.`

/** The words of a hint: [main line, follow-up]. */
export function hintText(h: RecoveryHint | null | undefined, today: ISODate = todayISO()): [string, string] | null {
  if (!h) return null
  const day = hintDay('day' in h ? h.day : undefined, today)
  if (h.kind === 'rest') return ['Rest day, good timing.', regionLine(h.region, day)]
  if (h.kind === 'lighter') return [regionLine(h.region, day), 'Go a bit lighter today, or swap the session.']
  if (h.kind === 'split') return [regionLine(h.region, day), h.region === 'legs' ? 'Upper body today?' : 'Legs today?']
  if (h.kind === 'covered') return [groupLine(h.group, h.days), 'Today’s plan takes care of that.']
  if (h.kind === 'neglect') return [groupLine(h.group, h.days), 'A few sets today would be nice.']
  return null
}

/**
 * Settings → Recovery tips switched on or off. On also brings back a card put away for today with
 * its ×: a switch that says on while the card stays gone read as broken (Discord, 2026-11-05).
 * Mutates the draft `s`.
 */
export function setRecoveryHint<T extends Pick<AppState, 'recoveryHint' | 'recoveryHintDay'>>(s: T, on: unknown): T {
  s.recoveryHint = !!on
  if (on) s.recoveryHintDay = null
  return s
}
