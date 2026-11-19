// Several weigh-ins a day, each with its time (#859).
//
// S.bodyweight stays what it always was to everything that reads it: one entry per day,
// `{ d, w, t }`, sorted by day, `w` that day's weight and `t` when the day was last edited.
// What is new rides inside the day, where an older app keeps it without knowing it:
//
//   { d: '2026-10-28', w: 80.1, t: 1761630000000,
//     ins: [ { id: 'k3x9a', at: '07:12', w: 80.1, t: 1761630000000 },
//            { id: 'p0q2c', at: '21:40', w: 81.0, t: 1761675000000 } ],
//     gone: { r8a1d: 1761650000000 } }
//
//   - `ins`, the readings of the day: a stable id (unique within the day), `at` the local time
//     of day ('HH:MM', null when it is not known), the weight in the profile's unit, `t` when the
//     reading was last edited. Older data may carry `src` / `sid` on a reading or `src` on a day
//     (read in from a source the fork removed): they are dropped when read, so such a weigh-in
//     is a plain typed one.
//   - `gone`, the readings removed from a day that still has others: id → when. A reading edited
//     after its removal comes back, as everywhere else in the sync (lib/sync-merge.js).
//   - `w` is a mirror: the day's one value as the profile's "Daily value" setting
//     (S.bwDaily: 'first', the default, since a morning weight is the one worth comparing,
//     'avg' or 'last') picks it from the readings. Every chart, the trend, the goal line,
//     Wrapped, the Coach and the MCP server read `w` and so all agree.
//   - `t` is the latest stamp of the day: of its readings and of its removals.
//
// A day with no `ins` is a weigh-in from before: one reading, no time, id '0' (readingsOf).
//
// Older apps (1.4.3 and before) merge whole days, the later `t` winning, and edit a day in place
// (`ex.w = n; ex.t = now`). So a day they did not touch travels through them whole, `ins` and all.
// A day they edited has a `t` its readings do not explain and a `w` that is not the daily value:
// that edit is taken as a correction of the reading the daily value came from (absorbLegacyEdit),
// the way that app's user saw it. Deleting a day there deletes the whole day, as it did.

import type { AppState, BodyweightDailyMode, BodyweightDay, WeighIn } from './domain-types.ts'

// A weigh-in or a day as stored: an older copy may still carry the source marks of a removed
// health-store import (`src`, `sid`), which every writer here drops.
type LegacyMarks = { src?: unknown; sid?: unknown }
export type StoredWeighIn = WeighIn & LegacyMarks
export type StoredDay = Omit<BodyweightDay, 'ins'> & LegacyMarks & { ins?: StoredWeighIn[] }
/** What Undo of a removed weigh-in needs (removeWeighIn). */
export interface WeighInUndo {
  d: string
  reading: WeighIn
  day: StoredDay | null
}
type JsonMap = Record<string, unknown>
type BodyState = Pick<AppState, 'bodyweight' | 'bwDaily'>

const DAILY_MODES: readonly BodyweightDailyMode[] = ['first', 'avg', 'last']
export const DEFAULT_TIME = '08:00'
const LEGACY_ID = '0'

function list<T>(v: T[] | null | undefined): T[]
function list(v: unknown): unknown[]
function list(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}
const isMap = (v: unknown): v is JsonMap => !!v && typeof v === 'object' && !Array.isArray(v)
// A day as stored in S.bodyweight: any object there is read as one (its fields checked as read).
export function isStoredDay(v: unknown): v is StoredDay {
  return isMap(v)
}
const num = (v: unknown) => Number(v) || 0
const round1 = (n: unknown) => Math.round(Number(n) * 10) / 10
const round2 = (n: unknown) => Math.round(Number(n) * 100) / 100
const p2 = (n: unknown) => String(n).padStart(2, '0')

/** The profile's choice of daily value; anything unknown reads as 'first'. */
export const dailyModeOf = (S: { bwDaily?: unknown } | null | undefined): BodyweightDailyMode =>
  DAILY_MODES.find((m) => m === S?.bwDaily) ?? 'first'

/** Local calendar day of a time in ms, 'YYYY-MM-DD'. */
export const dayOf = (ms: number) => {
  const x = new Date(ms)
  return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`
}
/** Local time of day of a time in ms, 'HH:MM'. */
export const timeOf = (ms: number) => {
  const x = new Date(ms)
  return `${p2(x.getHours())}:${p2(x.getMinutes())}`
}
/** A clean 'HH:MM', or null. */
export function cleanTime(v: unknown): string | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v ?? '').trim())
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null
  return `${p2(Number(m[1]))}:${m[2]}`
}
/** The moment a reading was taken, in local time: its day at its time (noon without one). */
export function readingAt(d: unknown, at: unknown): number {
  const [y, mo, da] = String(d).split('-').map(Number)
  const tm = cleanTime(at)
  const [h, mi] = tm ? tm.split(':').map(Number) : [12, 0]
  // A missing part reads as NaN, as `new Date` would have been given undefined.
  return new Date(y ?? NaN, (mo || 1) - 1, da || 1, h ?? NaN, mi ?? NaN, 0, 0).getTime()
}

/** A new reading id: short, random, unique enough within a day. */
const newReadingId = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3)

// Readings by time of day; one without a time first (an old weigh-in was nearly always the
// morning's), then by when it was entered.
const byTime = (a: { at?: string | null; t?: unknown }, b: { at?: string | null; t?: unknown }) => {
  const x = a.at || '',
    y = b.at || ''
  return x < y ? -1 : x > y ? 1 : num(a.t) - num(b.t)
}

function cleanReading(r: unknown): StoredWeighIn | null {
  if (!isMap(r) || r.id == null || !(Number(r.w) > 0)) return null
  const out: StoredWeighIn & JsonMap = { ...r, id: String(r.id), at: cleanTime(r.at), w: Number(r.w) }
  delete out.src
  delete out.sid
  if (out.t != null) out.t = num(out.t)
  return out
}

/**
 * The readings of one day, sorted by time. A day from before (`ins` absent) is one reading with
 * id '0', its time the moment it was typed when that was on its own day.
 */
export function readingsOf(e: StoredDay | JsonMap | null | undefined): WeighIn[] {
  if (!isMap(e)) return []
  if (Array.isArray(e.ins)) return e.ins.map(cleanReading).filter((r): r is StoredWeighIn => r != null).sort(byTime)
  if (!(Number(e.w) > 0)) return []
  const t = num(e.t)
  return [{ id: LEGACY_ID, at: t > 0 && dayOf(t) === e.d ? timeOf(t) : null, w: Number(e.w), t }]
}

/** How many readings a day holds. */

/** The one value of a day from its readings: the first, the average or the last. */
export function dailyValue(readings: readonly { w?: unknown }[] | null | undefined, mode: string = 'first'): number | null {
  const rs = (readings && Array.isArray(readings) ? readings : []).filter((r) => Number(r?.w) > 0)
  const first = rs[0],
    last = rs[rs.length - 1]
  if (!first || !last) return null
  if (mode === 'last') return Number(last.w)
  if (mode === 'avg') return round2(rs.reduce((s, r) => s + Number(r.w), 0) / rs.length)
  return Number(first.w)
}

/** The latest stamp a day's readings and removals explain. */
function stampOf(e: StoredDay | null | undefined) {
  let m = 0
  for (const r of list(e?.ins)) m = Math.max(m, num(r?.t))
  if (isMap(e?.gone)) for (const v of Object.values(e.gone)) m = Math.max(m, num(v))
  return m
}

/**
 * An older app's edit of a day that has readings (see the header): its `t` moved past what the
 * readings explain and its `w` is not the daily value. The new weight goes to the reading the
 * daily value is read from (the first, or the last for 'last'), as an edit made then. Mutates `e`.
 */
export function absorbLegacyEdit<T extends StoredDay | null | undefined>(e: T, mode: string = 'first'): T {
  if (!isMap(e) || !Array.isArray(e.ins) || !e.ins.length) return e
  const st = stampOf(e),
    t = num(e.t)
  if (t === st || !(Number(e.w) > 0)) return e
  const rs = readingsOf(e)
  if (!rs.length || Number(e.w) === dailyValue(rs, mode)) return e
  const pick = mode === 'last' ? rs[rs.length - 1] : rs[0]
  const r = pick && e.ins.find((x) => String(x?.id) === pick.id)
  if (!r) return e
  r.w = round1(e.w)
  r.t = Math.max(t, st + 1)
  delete r.src
  delete r.sid
  e.t = r.t
  return e
}

/**
 * Brings a day's mirror up to date with its readings: `w` the daily value, `t` the latest stamp
 * (an old `src` mark dropped). Readings removed after their last edit are dropped.
 * A day with readings stays in the readings form. Returns the day, or null when nothing is left.
 * Mutates `e`.
 */
export function settleDay(
  e: StoredDay | null | undefined,
  mode: string = 'first',
  { absorb = true }: { absorb?: boolean } = {},
): StoredDay | null {
  if (!isMap(e)) return null
  if (!Array.isArray(e.ins)) return Number(e.w) > 0 ? e : null
  if (absorb) absorbLegacyEdit(e, mode)
  const gone: Record<string, number> = isMap(e.gone) ? e.gone : {}
  const rs = e.ins
    .map(cleanReading)
    .filter((r): r is StoredWeighIn => !!r && !(num(gone[r.id]) > 0 && num(gone[r.id]) >= num(r.t)))
    .sort(byTime)
  // One id once: the later edit of it.
  const seen = new Map<string, StoredWeighIn>()
  for (const r of rs) {
    const cur = seen.get(r.id)
    if (!cur || num(r.t) > num(cur.t)) seen.set(r.id, r)
  }
  e.ins = [...seen.values()].sort(byTime)
  if (!e.ins.length) return null
  if (isMap(e.gone)) {
    const g = e.gone
    for (const k of Object.keys(g)) if (!(num(g[k]) > 0)) delete g[k]
    if (!Object.keys(g).length) delete e.gone
  }
  // A day with readings has a value (every reading kept weighs more than 0).
  e.w = dailyValue(e.ins, mode) ?? 0
  e.t = Math.max(stampOf(e), e.ins.some((r) => r.t == null) ? num(e.t) : 0)
  delete e.src
  return e
}

/** settleDay on every day of S.bodyweight (S mutated), for a change of S.bwDaily and after merges. */
export function settleAll<T extends { bodyweight?: unknown; bwDaily?: unknown } | null | undefined>(
  S: T,
  mode: string = dailyModeOf(S),
): T {
  if (!S || !Array.isArray(S.bodyweight)) return S
  const days: unknown[] = S.bodyweight
  S.bodyweight = days
    .map((e) => (isStoredDay(e) && Array.isArray(e.ins) ? settleDay(e, mode) : e))
    .filter((e) => e != null)
  return S
}

/**
 * A day turned into the readings form, keeping what it had as reading '0'; a day an older app
 * edited takes that edit in first (absorbLegacyEdit). The writers below change a day only after
 * this, and settle it without looking for such an edit again: their own change is not one.
 * Mutates `e`.
 */
function toReadings(e: StoredDay, mode: string): asserts e is StoredDay & { ins: StoredWeighIn[] } {
  absorbLegacyEdit(e, mode)
  if (!Array.isArray(e.ins)) {
    e.ins = readingsOf(e)
    delete e.src
  }
}

const OWN = { absorb: false }
const sortDays = (days: StoredDay[]) =>
  days.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0))


/**
 * Adds a reading to S.bodyweight (mutated): on day `d` at time `at` ('HH:MM'). A reading at the
 * same time on that day is corrected instead (a second save of the same weigh-in). `t` is when it
 * was entered; `id` as in the header. Returns the reading, or null when the weight is no weight.
 */
export interface NewWeighIn {
  d?: string
  at?: string | null
  w?: unknown
  t?: number
  id?: string | null
}
type DaysState = { bodyweight?: StoredDay[]; bwDaily?: unknown }
export function addWeighIn(
  S: DaysState,
  { d, at = null, w, t = Date.now(), id = null }: NewWeighIn = {},
  mode: string = dailyModeOf(S),
): StoredWeighIn | null {
  const n = round1(w)
  if (!(n > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(String(d || ''))) return null
  const days = Array.isArray(S.bodyweight) ? S.bodyweight : (S.bodyweight = [])
  const tm = cleanTime(at)
  const r: StoredWeighIn = { id: String(id || newReadingId()), at: tm, w: n, t: num(t) }
  let day = days.find((b) => b && b.d === d)
  let kept = r.id
  if (!day) {
    day = { d: String(d), w: n, t: r.t, ins: [r] }
    days.push(day)
  } else {
    toReadings(day, mode)
    const same = day.ins.find((x) => x && (String(x.id) === r.id || (tm && cleanTime(x.at) === tm)))
    if (same) {
      kept = String(same.id)
      Object.assign(same, r, { id: same.id })
      delete same.src
      delete same.sid
    } else day.ins.push(r)
    if (isMap(day.gone)) delete day.gone[r.id]
    day.t = Math.max(num(day.t), num(r.t))
  }
  settleDay(day, mode, OWN)
  sortDays(days)
  return day.ins?.find((x) => x.id === kept) || r
}

/**
 * Removes one reading (S mutated). The last reading of a day takes the whole day with it, which
 * the store records as a removed day (stampDeletions). Returns what Undo needs to put it back:
 * { d, reading, day } (`day` the whole day when it went), or null.
 */
export function removeWeighIn(
  S: DaysState,
  d: string,
  id: unknown,
  now = Date.now(),
  mode: string = dailyModeOf(S),
): WeighInUndo | null {
  const days = list(S?.bodyweight)
  const i = days.findIndex((b) => b && b.d === d)
  const day = days[i]
  if (i < 0 || !day) return null
  const rs = readingsOf(day)
  const reading = rs.find((r) => r.id === String(id))
  if (!reading) return null
  if (rs.length <= 1) {
    days.splice(i, 1)
    return { d, reading, day: JSON.parse(JSON.stringify(day)) }
  }
  toReadings(day, mode)
  const at = Math.max(num(now), stampOf(day) + 1, num(day.t) + 1)
  day.ins = day.ins.filter((r) => String(r.id) !== reading.id)
  day.gone = { ...(isMap(day.gone) ? day.gone : {}), [reading.id]: at }
  settleDay(day, mode, OWN)
  day.t = at
  return { d, reading, day: null }
}

/**
 * Undo of removeWeighIn: the reading back on its day, stamped as edited now so a device that
 * synced the removal keeps it too. A whole day comes back as it was (the store marks it as added
 * back). Mutates S.
 */
export function restoreWeighIn(
  S: DaysState,
  undo: WeighInUndo | null | undefined,
  now = Date.now(),
  mode: string = dailyModeOf(S),
): boolean {
  if (!undo?.reading) return false
  const days = Array.isArray(S.bodyweight) ? S.bodyweight : (S.bodyweight = [])
  const day = days.find((b) => b && b.d === undo.d)
  if (!day) {
    if (undo.day) {
      days.push(JSON.parse(JSON.stringify(undo.day)))
      sortDays(days)
      return true
    }
    addWeighIn(S, { ...undo.reading, d: undo.d, t: Math.max(num(now), num(undo.reading.t) + 1) }, mode)
    return true
  }
  if (readingsOf(day).some((r) => r.id === undo.reading.id)) return false
  toReadings(day, mode)
  const t = Math.max(num(now), stampOf(day) + 1, num(day.t) + 1)
  day.ins.push({ ...undo.reading, t })
  if (isMap(day.gone)) delete day.gone[undo.reading.id]
  settleDay(day, mode, OWN)
  sortDays(days)
  return true
}

/**
 * Changes one reading: its weight, its time, its day. Moving it to another day takes it off the
 * first (as removeWeighIn) and adds it there under the same id. Returns the reading's day and id,
 * or null. Mutates S.
 */
export function editWeighIn(
  S: DaysState,
  d: string,
  id: unknown,
  { d: to = d, at, w }: { d?: string; at?: string | null; w?: unknown } = {},
  now = Date.now(),
  mode: string = dailyModeOf(S),
): { d: string; id: string } | null {
  const day = list(S?.bodyweight).find((b) => b && b.d === d)
  const old = day && readingsOf(day).find((r) => r.id === String(id))
  if (!day || !old) return null
  const next = { w: w != null ? w : old.w, at: at !== undefined ? at : old.at }
  if (to !== d) {
    removeWeighIn(S, d, id, now, mode)
    const r = addWeighIn(S, { ...old, ...next, d: to, t: now, id: old.id }, mode)
    return r ? { d: to, id: r.id } : null
  }
  toReadings(day, mode)
  const r = day.ins.find((x) => String(x.id) === old.id)
  if (!r) return null
  r.w = round1(next.w)
  r.at = cleanTime(next.at)
  r.t = Math.max(num(now), stampOf(day) + 1)
  delete r.src
  delete r.sid
  settleDay(day, mode, OWN)
  return { d, id: r.id }
}

/**
 * Two copies of one day, merged (lib/sync-merge.ts mergeBodyweight). Two days from before
 * (no readings) keep the old rule: the one edited later. Otherwise
 * the readings of both, by id, each as edited last; the removals of both; nothing removed after
 * its last edit. Returns the merged day, or null when no reading is left.
 */
export function mergeDay(a: StoredDay, b: StoredDay, mode: string = 'first'): StoredDay | null {
  if (!Array.isArray(a?.ins) && !Array.isArray(b?.ins)) {
    return num(b.t) > num(a.t) ? b : a
  }
  const A: StoredDay = absorbLegacyEdit(JSON.parse(JSON.stringify(a)), mode)
  const B: StoredDay = absorbLegacyEdit(JSON.parse(JSON.stringify(b)), mode)
  const gone: Record<string, number> = {}
  for (const g of [A.gone, B.gone])
    if (isMap(g)) for (const [k, v] of Object.entries(g)) if (num(v) > num(gone[k])) gone[k] = num(v)
  const by = new Map<string, WeighIn>()
  for (const r of [...readingsOf(A), ...readingsOf(B)]) {
    const cur = by.get(r.id)
    if (!cur || num(r.t) > num(cur.t)) by.set(r.id, r)
  }
  const base = num(B.t) > num(A.t) ? B : A
  const out: StoredDay = { ...base, ins: [...by.values()], t: Math.max(num(A.t), num(B.t)) }
  delete out.gone
  if (Object.keys(gone).length) out.gone = gone
  return settleDay(out, mode)
}

/** The date and time to show for a reading: "07:12", or '' without a time. */
export const readingTime = (r: { at?: unknown } | null | undefined): string => cleanTime(r?.at) || ''

/** Every reading of S.bodyweight as one flat list, oldest first: [{ d, id, at, w, t }]. */
export function allReadings(bodyweight: readonly StoredDay[] | null | undefined): (WeighIn & { d: string })[] {
  const out: (WeighIn & { d: string })[] = []
  if (!Array.isArray(bodyweight)) return out
  for (const e of bodyweight) {
    if (!e?.d) continue
    for (const r of readingsOf(e)) out.push({ ...r, d: e.d })
  }
  return out.sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : byTime(x, y)))
}

/**
 * The time the weigh-in sheet starts on: now for today; for an earlier day the time of that
 * day's first reading, or 08:00.
 */
export function defaultTimeFor(S: DaysState | null | undefined, d: string, today: string, now = Date.now()): string {

  if (d === today) return timeOf(now)
  const day = list(S?.bodyweight).find((b) => b && b.d === d)
  const first = day ? readingsOf(day)[0] : null
  return first?.at || DEFAULT_TIME
}
