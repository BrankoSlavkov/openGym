// Activities (v1.4.5, gm-hooks): a run, a ride, a football match, a climbing night. Sport that is
// not a gym workout: no sets, no volume, no PRs, and they stay out of everything that reads
// S.workouts, the way recovery sessions do (lib/recovery-sessions.ts). They are typed in by hand
// on the day sheet or in History. Older data may carry a `src` from a source the fork removed
// (an import, a health store, a sister app); it is read as a manual entry and the mark dropped.
//
// They show in History and the month calendar, they load the muscles they use in the recovery
// model (lib/recovery.js `activities`), and they count for the week streak only when the profile
// asks for it (`S.activityStreak`, Settings → Look & Home; the walk is api/coach/core/streak.ts,
// shared with the server).
//
// Stored one entry per session, keyed by its id, like recovery sessions:
//
//   S.activities = { '<id>': { d: '2026-11-06', sport: 'run', min: 42, km?: 8.1, at?: ms, title?: '…', _ts }, … }
//
// A removal is a stamped empty entry (`{ _ts }`), never a deleted key, so it syncs.
import { NOTE_MAX } from './history.ts'
import type { Activities, Activity, AppState, Sport } from './domain-types.ts'

type ActivityState = Pick<AppState, 'activities'> | null | undefined
type StampedActivity = Activity & { id: string; _ts: number }
type SportTotal = { sport: Sport; n: number; min: number; km: number }

export const SPORTS: readonly Sport[] = [
  'walk',
  'run',
  'ride',
  'swim',
  'hike',
  'row',
  'ski',
  'football',
  'racket',
  'ball',
  'climb',
  'fight',
  'yoga',
  'dance',
  'other',
]
export const SPORT_LABEL = {
  walk: 'Walking',
  run: 'Run',
  ride: 'Ride',
  swim: 'Swim',
  hike: 'Hike',
  row: 'Rowing',
  ski: 'Skiing',
  football: 'Football',
  racket: 'Racket sports',
  ball: 'Ball games',
  climb: 'Climbing',
  fight: 'Boxing & martial arts',
  yoga: 'Yoga & pilates',
  dance: 'Dance',
  other: 'Other sport',
}
export const SPORT_ICON = {
  walk: 'figureRun',
  run: 'figureRun',
  ride: 'bike',
  swim: 'swim',
  hike: 'tree',
  row: 'arm',
  ski: 'snowflake',
  football: 'target',
  racket: 'bolt',
  ball: 'trophy',
  climb: 'pullup',
  fight: 'boxing',
  yoga: 'stretch',
  dance: 'sparkles',
  other: 'flag',
}
// The durations the sheet offers in one tap, in minutes.
export const SPORT_PRESETS = [30, 60, 90]
export const ACTIVITY_MIN_MAX = 24 * 60
const TITLE_MAX = 80

// What a sport asks of the muscles, for the recovery model: per 30 minutes, in hard-set
// equivalents, spread over the muscles by weight (the way musclesOf weights an exercise). Rough on
// purpose and on the gentle side: 90 minutes of football leaves the legs "recovering", a 45-minute
// easy run tired calves, a yoga class next to nothing. lib/recovery.js caps one session at 12 sets
// per muscle, like a workout.
const SPORT_LOAD: Record<Sport, { sets: number; muscles: Record<string, number> }> = {
  walk: { sets: 0.5, muscles: { quadriceps: 0.6, gluteal: 0.6, calves: 0.5, hamstring: 0.3 } },
  run: { sets: 3, muscles: { calves: 0.8, quadriceps: 0.6, hamstring: 0.5, gluteal: 0.5, 'hip-flexors': 0.3 } },
  ride: { sets: 2.5, muscles: { quadriceps: 0.9, gluteal: 0.5, hamstring: 0.3, calves: 0.3 } },
  swim: { sets: 2, muscles: { lats: 0.7, 'front-delts': 0.4, 'side-delts': 0.3, triceps: 0.3, 'upper-back': 0.3 } },
  hike: { sets: 1.5, muscles: { quadriceps: 0.6, gluteal: 0.6, calves: 0.5, hamstring: 0.3 } },
  row: {
    sets: 2.5,
    muscles: { lats: 0.6, 'upper-back': 0.6, quadriceps: 0.5, gluteal: 0.4, biceps: 0.3, hamstring: 0.3 },
  },
  ski: { sets: 2.5, muscles: { quadriceps: 0.9, gluteal: 0.5, adductors: 0.4, abs: 0.2 } },
  football: {
    sets: 3,
    muscles: { quadriceps: 0.7, hamstring: 0.7, calves: 0.6, gluteal: 0.5, adductors: 0.5, 'hip-flexors': 0.4 },
  },
  racket: {
    sets: 2,
    muscles: { calves: 0.5, quadriceps: 0.5, forearm: 0.5, 'front-delts': 0.3, obliques: 0.3, adductors: 0.3 },
  },
  ball: { sets: 2.5, muscles: { quadriceps: 0.6, calves: 0.6, gluteal: 0.4, hamstring: 0.4, 'front-delts': 0.2 } },
  climb: { sets: 3.5, muscles: { forearm: 1, lats: 0.7, biceps: 0.6, 'upper-back': 0.5, 'rear-delts': 0.3 } },
  fight: {
    sets: 2.5,
    muscles: { 'front-delts': 0.5, 'side-delts': 0.3, triceps: 0.3, obliques: 0.4, abs: 0.3, calves: 0.3 },
  },
  yoga: { sets: 0.5, muscles: { abs: 0.3, 'hip-flexors': 0.3, hamstring: 0.2 } },
  dance: { sets: 1.5, muscles: { calves: 0.5, quadriceps: 0.4, gluteal: 0.3 } },
  other: { sets: 1, muscles: { quadriceps: 0.3, calves: 0.3 } },
}

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const ISO = /^\d{4}-\d{2}-\d{2}$/
const roundKm = (v: number) => Math.round(v * 100) / 100

/** One stored entry read back: { d, sport, min, km?, at?, title?, note? } or null for a cleared or broken one. */
export function readActivity(entry: unknown): Activity | null {
  if (!isMap(entry) || typeof entry.d !== 'string' || !ISO.test(entry.d)) return null
  const sport = SPORTS.find((sport) => sport === entry.sport) ?? 'other'
  const min = Math.round(Number(entry.min))
  if (!Number.isFinite(min) || min < 1) return null
  const km = Number(entry.km)
  const at = Number(entry.at)
  const title = typeof entry.title === 'string' ? entry.title.trim().slice(0, TITLE_MAX) : ''
  const note = typeof entry.note === 'string' ? entry.note.trim().slice(0, NOTE_MAX) : ''
  return {
    d: entry.d,
    sport,
    min: Math.min(ACTIVITY_MIN_MAX, min),
    ...(km > 0 && km < 1000 ? { km: roundKm(km) } : {}),
    ...(at > 0 ? { at } : {}),
    ...(title ? { title } : {}),
    ...(note ? { note } : {}),
  }
}

/** Every activity, newest day first, as { id, d, sport, min, … }. */
export function activitiesOf(S: ActivityState): StampedActivity[] {
  const map = S?.activities && isMap(S.activities) ? S.activities : {}
  const out: StampedActivity[] = []
  for (const [id, e] of Object.entries(map)) {
    const a = readActivity(e)
    if (a) out.push({ id, ...a, _ts: Number(e._ts) || 0 })
  }
  return out.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : (b.at || 0) - (a.at || 0) || b._ts - a._ts))
}

/** The activities on `iso`. */
export const activitiesOn = (S: ActivityState, iso: string) => activitiesOf(S).filter((a) => a.d === iso)

/** The days that hold one, as a Set of ISO dates. */
export const activityDays = (S: ActivityState) => new Set(activitiesOf(S).map((a) => a.d))

/** Whether the week streak counts these days too (off unless asked for). */

/**
 * S.activities with `id` set to `activity`, stamped `now`. Null (or an unusable one) clears it with
 * a stamped empty entry, so the removal syncs.
 */
export function withActivity(map: Activities | null | undefined, id: string, activity: unknown, now = Date.now()): Activities {
  const clean = activity ? readActivity(activity) : null
  return { ...(isMap(map) ? map : {}), [id]: clean ? { ...clean, _ts: now } : { _ts: now } }
}

/** What a row calls it: its own title when it came with one, else the sport. */
export const activityName = (a?: Partial<Activity> | null | undefined) =>
  a?.title || (a?.sport ? SPORT_LABEL[a.sport] : '') || SPORT_LABEL.other

/** "Run · 42 min · 8.1 km" (km in the profile's unit is the caller's business: `dist` formats it). */
export function activityLine(a?: Activity | null | undefined, dist = (km: number) => `${km} km`) {
  if (!a) return ''
  return [activityName(a), `${a.min} min`, a.km ? dist(a.km) : null].filter(Boolean).join(' · ')
}

/** Minutes, sessions and km per sport in the days [from, to], for a month or a report line. */
export function activityTotals(S: ActivityState, from: string, to: string) {
  const by = new Map<Sport, SportTotal>()
  let min = 0,
    n = 0,
    km = 0
  const days = new Set()
  for (const a of activitiesOf(S)) {
    if (a.d < from || a.d > to) continue
    const s = by.get(a.sport) ?? { sport: a.sport, n: 0, min: 0, km: 0 }
    by.set(a.sport, s)
    s.n++
    s.min += a.min
    s.km += a.km || 0
    n++
    min += a.min
    km += a.km || 0
    days.add(a.d)
  }
  const sports = [...by.values()]
    .map((s) => ({ ...s, km: roundKm(s.km) }))
    .sort((a, b) => b.min - a.min || (a.sport < b.sport ? -1 : 1))
  return { n, min, km: roundKm(km), days: days.size, sports }
}

/* ---------------------------------------------------------------- recovery ---- */

const localNoon = (iso: string) => new Date(iso + 'T12:00:00').getTime()

/**
 * What lib/recovery.js fatigueOf takes as `activities`: one item per activity of the last
 * `windowMs`, { timestamp, sets: { slug: hard-set equivalents } }. The session's end, if it has
 * a start, else the day's noon. Off with S.activityRecovery === false.
 */
export function activityStimuli(S?: (NonNullable<ActivityState> & Pick<AppState, 'activityRecovery'>) | null | undefined, now = Date.now(), windowMs = 30 * 86400e3) {
  if (S?.activityRecovery === false) return []
  const out = []
  for (const a of activitiesOf(S)) {
    const ts = a.at != null && a.at > 0 ? a.at + a.min * 60e3 : localNoon(a.d)
    if (!(ts <= now) || now - ts > windowMs) continue
    const load = SPORT_LOAD[a.sport] || SPORT_LOAD.other
    const scale = (load.sets * a.min) / 30
    const sets: Record<string, number> = {}
    for (const [slug, w] of Object.entries(load.muscles)) sets[slug] = scale * w
    out.push({ timestamp: ts, sets })
  }
  return out
}
