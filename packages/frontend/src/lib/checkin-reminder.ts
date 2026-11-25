// Check-in reminders (gm-journal): "measure your waist every 14 days, a progress photo every 4
// weeks, in the morning". One reminder per thing you track, all of them bundled into one
// notification on a day where any is due, never one ping per tape measure.
//
//   S.checkinReminder = { on, time: 'HH:MM', tz, items: { '<key>': { every: <days>, since: 'YYYY-MM-DD' } } }
//
// A key is 'weight' (a weigh-in), 'photos' (a progress photo, on a workout or filed under a day),
// a measurement's key ('waist', 'other:<id>') or BP_KEY for blood pressure. An item is due once
// `every` days have gone by since you last logged it (or since the reminder was set, for something
// never logged yet); while it stays undone it comes back every few days rather than every day.
// Logging it resets the count, which is all "done" means here: there is nothing to tick off.
//
// Where it goes off: in a browser signed in to a server, as a web push from the server's reminder tick, which needs the browser's
// push switch (Settings → Notifications). The server reads the same rule from api/checkin-reminder.js,
// a hand copy of dueKinds below (the api image has no frontend): change both together, the tests
// mirror each other (lib/checkin-reminder.test.js, api/test/checkin-reminder.test.js).
import { measurementValue, MEASUREMENT_FIELDS, BP_KEY } from './measurements.ts'
import { workoutMediaOf, normalizeMediaRef } from './media-refs.ts'
import type { AppState, CheckinReminder, CheckinReminderItem } from './domain-types.ts'

type CleanReminder = Required<Pick<CheckinReminder, 'on' | 'time' | 'items'>> & Pick<CheckinReminder, 'tz'>

const DEFAULT_TIME = '07:30'
export const EVERY_CHOICES = [7, 14, 28]

const EVERY_MAX = 90
// How often an item that stays undone comes back after its day: at most this many days apart.
const OVERDUE_EVERY = 3
const isMap = (v: unknown): boolean => !!v && typeof v === 'object' && !Array.isArray(v)
const ISO = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const dayNum = (iso: string) => Math.round(new Date(iso + 'T12:00:00Z').getTime() / 86400000)

/** The settings as kept, with defaults: { on, time, tz?, items }. */
export function reminderOf(S?: Pick<AppState, 'checkinReminder'> | null | undefined): CleanReminder {
  const r = S?.checkinReminder && isMap(S.checkinReminder) ? S.checkinReminder : {}
  const items: Record<string, CheckinReminderItem> = {}
  for (const [k, v] of Object.entries(r.items && isMap(r.items) ? r.items : {})) {
    const every = Math.round(Number(v?.every))
    if (!k || !(every >= 1)) continue
    items[k] = { every: Math.min(EVERY_MAX, every), ...(typeof v.since === 'string' && ISO.test(v.since) ? { since: v.since } : {}) }
  }
  return {
    on: r.on === true,
    time: typeof r.time === 'string' && TIME.test(r.time) ? r.time : DEFAULT_TIME,
    ...(typeof r.tz === 'string' && r.tz ? { tz: r.tz } : {}),
    items,
  }
}

/** The last day `key` was logged on or before `iso`, or null. */
export function lastLogged(S: AppState | null | undefined, key: string, iso = '9999-12-31') {
  let last: string | null = null
  const see = (d?: string | undefined) => {
    if (typeof d === 'string' && ISO.test(d) && d <= iso && (!last || d > last)) last = d
  }
  if (key === 'weight') {
    for (const b of Array.isArray(S?.bodyweight) ? S.bodyweight : []) if (b && b.w > 0) see(b.d)
  } else if (key === 'photos') {
    // Read straight from S.dayPhotos (lib/day-photos.js), a cleared entry has no `m`.
    for (const p of Object.values(S?.dayPhotos && isMap(S.dayPhotos) ? S.dayPhotos : {}))
      if (isMap(p) && normalizeMediaRef(p.m)) see(p.d)
    for (const w of Array.isArray(S?.workouts) ? S.workouts : [])
      if (workoutMediaOf(w, Infinity).some((m) => m.kind === 'image')) see(w?.d)
  } else {
    const k = key === BP_KEY ? 'bpSys' : key
    for (const e of Array.isArray(S?.measurements) ? S.measurements : []) if (measurementValue(e, k) != null) see(e?.d)
  }
  return last
}

/** Whether one item is due on `iso`, given when it was last logged. */
export function itemDue(item: CheckinReminderItem, last: string | null, iso: string) {
  const anchor = last && (!item.since || last > item.since) ? last : item.since || last
  if (!anchor) return true
  const days = dayNum(iso) - dayNum(anchor)
  if (days < item.every) return false
  return (days - item.every) % Math.min(item.every, OVERDUE_EVERY) === 0
}

/** The keys due on `iso` (none with the reminder off). */
export function dueKeys(S: AppState | null | undefined, iso: string) {
  const r = reminderOf(S)
  if (!r.on) return []
  return Object.entries(r.items)
    .filter(([k, item]) => itemDue(item, lastLogged(S, k, iso), iso))
    .map(([k]) => k)
}

/** What the day's one notification is about: 'measure', 'photos', 'both' or null. */
export function dueKind(keys: readonly string[]) {
  const photos = keys.includes('photos'),
    measure = keys.some((k) => k !== 'photos')
  return photos && measure ? 'both' : photos ? 'photos' : measure ? 'measure' : null
}

/** S.checkinReminder with `patch` merged in (items replaced whole when given). */
export function withReminder(S: Pick<AppState, 'checkinReminder'> | null | undefined, patch: CheckinReminder): CleanReminder {
  const cur = reminderOf(S)
  return { ...cur, ...patch, items: patch.items ? patch.items : cur.items }
}

/** What a key reads as: 'Waist', 'Blood pressure', 'Progress photo'. */
export function checkinLabel(S: Pick<AppState, 'customMeasurements'> | null | undefined, key: string) {
  if (key === 'weight') return 'Body weight'
  if (key === 'photos') return 'Progress photo'
  if (key === BP_KEY) return 'Blood pressure'
  if (key.startsWith('other:'))
    return (
      (Array.isArray(S?.customMeasurements) ? S.customMeasurements : []).find((c) => c?.id === key.slice(6))?.name ||
      null
    )
  const f = MEASUREMENT_FIELDS.find((x) => x.key === key)
  return f ? f.label : null
}
