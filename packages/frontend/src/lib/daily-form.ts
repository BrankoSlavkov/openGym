// Daily form (v1.4.5, gm-insights): a four-tap check-in before a workout, and "go lighter" when
// the day is a rough one. Optional on every level:
//
//   - S.dailyForm: off until switched on. Undefined means never asked: the Daily form card in Stats
//     asks once (Turn it on / Not for me), and Settings → Workout → Before and during switches it
//     either way. Starting a workout is never held up by the question. Nothing asks with the Health
//     module off.
//   - every row is optional, and Skip starts the workout as planned;
//   - "go lighter" is offered only when the answers add up to a rough day, and is never picked
//     for you: "As planned" stays the default.
//
// What it stores, one entry per day, the way day notes do (lib/day-notes.js):
//
//   S.dayForm = { '2026-11-06': { sleep: 2, energy: 3, sore: 4, stress: 2, lighter: 'load', _ts }, … }
//
// Each answer is 1 to 5. Sleep and energy: 5 is great. Soreness and stress: 5 is a lot of it, so
// the score turns those two round. A stamped map (lib/sync-merge.js STAMPED_MAPS), so the phone and
// the laptop each keep the days they answered, and a day answered twice keeps the later answer.
//
// Going lighter changes today's session only, through the same handlers the Coach's mid-workout
// changes use (lib/coach-adapt.js): open work sets 10% lighter (rounded to the gym's plates, warm-ups
// re-ramped) or one open work set fewer per exercise. The session is then kept out of progression
// (lib/session-noprog.js), so an easy day neither moves the next targets up nor counts as a miss.
// The header's "Don't count for progression" shows it and can turn it back on.
import { applyAdapt } from './coach-adapt.ts'
import { isWarmupRow, hasCompletedWork } from './workout-model.ts'
import { setSessionNoProg } from './session-noprog.ts'
import { isOn } from './modules.ts'
import { setDailyFormSource } from './deload-cycle.ts'
import type { ActiveEntry, ActiveSession, AppState, DailyFormLighter, DayForms, ISODate } from './domain-types.ts'
import type { AdaptChange } from './coach-adapt.ts'

/** The four check-in questions. */
export type FormKey = 'sleep' | 'energy' | 'sore' | 'stress'
/** A day's check-in read back: every answer 1 to 5 or null, and whether the day went lighter. */
export type FormReading = Record<FormKey, number | null> & { lighter: DailyFormLighter | null }

export const FORM_KEYS: readonly FormKey[] = ['sleep', 'energy', 'sore', 'stress']
// The two that read the other way round: 5 is bad.
const INVERTED = new Set<FormKey>(['sore', 'stress'])
// At or below this average (on the 1-to-5 "how good" scale) the check-in offers to go lighter.
const ROUGH_AT = 2.5
export const LIGHTER_KINDS: readonly DailyFormLighter[] = ['load', 'sets']
export const LIGHTER_PCT = 10

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const rating = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5 ? v : null)
const isLighter = (v: unknown): v is DailyFormLighter => v === 'load' || v === 'sets'

/** A stored entry read back: { sleep, energy, sore, stress, lighter } with what is missing as null, or null for none. */
export function readForm(entry: unknown): FormReading | null {
  if (!isMap(entry)) return null
  const out: FormReading = { sleep: null, energy: null, sore: null, stress: null, lighter: null }
  let any = false
  for (const k of FORM_KEYS) {
    out[k] = rating(entry[k])
    if (out[k] != null) any = true
  }
  if (!any) return null
  out.lighter = isLighter(entry.lighter) ? entry.lighter : null
  return out
}

/** The check-in of `iso`, or null. */
export const formOf = (S: AppState | null | undefined, iso: ISODate): FormReading | null =>
  readForm(S?.dayForm && isMap(S.dayForm) ? S.dayForm[iso] : null)

/** Every answered day, oldest first: [{ d, ...form }]. */
export function formDays(S?: AppState | null | undefined): (FormReading & { d: ISODate })[] {
  const map: DayForms = S?.dayForm && isMap(S.dayForm) ? S.dayForm : {}
  return Object.keys(map)
    .sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))
    .map((d) => {
      const f = readForm(map[d])
      return f ? { d, ...f } : null
    })
    .filter((f) => f !== null)
}

/** How good a day looks, 1 (rough) to 5 (great): the mean of the answers given, soreness and stress turned round. null for none. */
export function formScore(f?: Partial<Record<FormKey, number | null>> | null | undefined): number | null {
  if (!f) return null
  const vals = FORM_KEYS.map((k) => {
    const v = f[k]
    return v == null ? null : INVERTED.has(k) ? 6 - v : v
  }).filter((v): v is number => v != null)
  if (!vals.length) return null
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100
}

/** Whether the answers make a rough day: two answers at least, and a score at or under ROUGH_AT. */
export function isRough(f?: Partial<Record<FormKey, number | null>> | null | undefined): boolean {
  if (!f) return false
  const given = FORM_KEYS.filter((k) => f[k] != null).length
  const score = formScore(f)
  return given >= 2 && score != null && score <= ROUGH_AT
}

/**
 * Whether starting a workout shows the check-in: 'ask' when it is switched on, else null (off, never
 * asked, the Health module off, or today answered already).
 */
export function checkinMode(S: AppState | null | undefined, today: ISODate): 'ask' | null {
  if (!S || !isOn(S, 'health') || S.dailyForm !== true) return null
  return formOf(S, today) ? null : 'ask'
}

/** Whether the Daily form card asks once whether to switch the check-in on: never asked, and training. */
export const offerCheckin = (S?: AppState | null | undefined): boolean => !!S && isOn(S, 'health') && S.dailyForm == null && (S.workouts || []).length >= 3

/** S.dayForm with `iso` set to the answers in `f`, stamped `now`. Empty answers clear the day. */
export function withForm(map: DayForms | null | undefined, iso: ISODate, f: unknown, now: number = Date.now()): DayForms {
  const clean = readForm(f)
  const entry: DayForms[string] = { _ts: now }
  if (clean) {
    for (const k of FORM_KEYS) if (clean[k] != null) entry[k] = clean[k]
    if (clean.lighter) entry.lighter = clean.lighter
  }
  return { ...(isMap(map) ? map : {}), [iso]: entry }
}

const openWork = (entry?: ActiveEntry | null | undefined) => (entry?.sets || []).filter((s) => !isWarmupRow(s) && !hasCompletedWork(s))

/**
 * The changes "go lighter" makes to `active`, in the Coach's change format (lib/coach-adapt.js):
 * 'load' takes LIGHTER_PCT off every open work set that has a weight; 'sets' drops one open work set
 * from every exercise that has two or more. Exercises with nothing to change are left alone.
 */
export function lighterChanges(active: Pick<ActiveSession, 'entries'> | null | undefined, kind: unknown): AdaptChange[] {
  const out: AdaptChange[] = []
  ;(active?.entries || []).forEach((e, i) => {
    const open = openWork(e)
    if (!open.length) return
    const id = 'lighter-' + i
    if (kind === 'load') {
      const weighted = open.some((s) => Number(s.w) > 0 || Number(s.sides?.L?.w) > 0)
      if (weighted) out.push({ id, type: 'weight', entry: i, exId: e.id, pct: -LIGHTER_PCT })
    } else if (kind === 'sets' && open.length >= 2) {
      out.push({ id, type: 'sets', entry: i, exId: e.id, sets: open.length - 1 })
    }
  })
  return out
}

/**
 * Applies "go lighter" to the session in the store draft `s` (mutated). Returns how many
 * exercises changed; with none, nothing happens (not even the progression pause).
 */
export function goLighter(s: AppState | null | undefined, kind: unknown): number {
  if (!s?.active || !isLighter(kind)) return 0
  const changes = lighterChanges(s.active, kind)
  if (!changes.length) return 0
  const { applied } = applyAdapt(
    s,
    { kind: 'adapt', changes },
    changes.map((c) => c.id),
  )
  if (!applied.length) return 0
  setSessionNoProg(s.active, true)
  s.active.lighter = kind
  return applied.length
}

/** Whether a session can be made lighter at all in this way (the check-in offers only those that can). */
export const canGoLighter = (active: Pick<ActiveSession, 'entries'> | null | undefined, kind: unknown): boolean => lighterChanges(active, kind).length > 0

/**
 * The check-ins as the automatic deload suggestion reads them (lib/deload-cycle.js, docs/dev/
 * DELOAD_WEEKS.md): the days from `from` to `to` (inclusive) with an answer, each as its form score
 * turned into 0 (rough) to 1 (great). With the Health module off there is no daily form to read.
 */
export function dailyFormSource(S: AppState | null | undefined, from: ISODate, to: ISODate): { d: ISODate; score: number }[] {
  if (!S || !isOn(S, 'health')) return []
  return formDays(S)
    .filter((f) => f.d >= from && f.d <= to)
    .map((f) => ({ d: f.d, score: Math.round((((formScore(f) ?? NaN) - 1) / 4) * 100) / 100 }))
}

/** Hands the check-ins to the deload suggestion. Called once at start-up (main.jsx). */
export const registerDailyFormSource = (): void => setDailyFormSource(dailyFormSource)
