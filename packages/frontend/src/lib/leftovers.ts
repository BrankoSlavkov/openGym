// "Start with the exercises you didn't get to" (#985): a planned session that ended early leaves
// the rest of its routine for next time. Read back from the last saved workout and its routines,
// nothing stored but which offer was answered (S.leftoverSeen, the workout's key), so a phone and
// a laptop agree and an answered offer never comes back.
//
//   leftoversOf(S, today)   { key, d, routines: [{ id, name }], ex: [{ rid, id }] } or null
//   leftoversBefore(S, today, ids)   the same, minus the routines `ids` (the session about to
//                           start) already holds: those exercises come with it anyway
//   leadEntries(S, lead)    the session entries for them, built like Start builds a routine's
import { buildCombinedEntries } from './session-merge.ts'
import { canonicalExId } from './exercises.ts'
import type { AppState, ISODate, Workout } from './domain-types.ts'

/** What a session that ended early left for next time (leftoversOf). */
export interface Leftovers {
  key: string
  d: ISODate
  routines: { id: string; name: string }[]
  ex: { rid: string; id: string }[]
}

// An offer older than this is a different week's plan, not a session to finish.
export const LEFTOVER_DAYS = 7
const DAY = 86400000
const isISO = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
const keyOf = (w: Workout): string => String(w.id ?? `${w.d}|${w.start}`)
const days = (a: ISODate, b: ISODate): number => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY)

/** The most recent saved workout, newest date first, then the later start. */
function lastWorkout(S: AppState | null | undefined, today: ISODate): (Workout & { d: ISODate }) | null {
  let best: (Workout & { d: ISODate }) | null = null
  for (const w of Array.isArray(S?.workouts) ? S.workouts : []) {
    const d = w?.d
    if (!w || !isISO(d) || d > today) continue
    if (!best || d > best.d || (d === best.d && (Number(w.start) || 0) > (Number(best.start) || 0))) best = { ...w, d }
  }
  return best
}

export function leftoversOf(S: AppState | null | undefined, today: ISODate): Leftovers | null {
  const w = lastWorkout(S, today)
  if (!w || days(w.d, today) > LEFTOVER_DAYS || S?.leftoverSeen === keyOf(w)) return null
  const rids = [...new Set([...(w.routineIds || []), ...(w.routineId ? [w.routineId] : [])].filter(Boolean))]
  // A session with nothing logged was ticked off as done (a day marked done, an import), not
  // cut short: there is nothing it "didn't get to".
  if (!rids.length || !(Array.isArray(w.entries) && w.entries.length)) return null
  const done = new Set((w.entries || []).map((e) => canonicalExId(String(e?.id))))
  const routines: Leftovers['routines'] = [],
    ex: Leftovers['ex'] = []
  for (const rid of rids) {
    const r = (S?.routines || []).find((x) => x && x.id === rid)
    if (!r) continue
    const left = (r.ex || []).filter((e) => e && e.id != null && !done.has(canonicalExId(String(e.id))))
    if (!left.length) continue
    routines.push({ id: r.id, name: r.name })
    for (const e of left) ex.push({ rid: r.id, id: String(e.id) })
  }
  return ex.length ? { key: keyOf(w), d: w.d, routines, ex } : null
}

export function leftoversBefore(
  S: AppState | null | undefined,
  today: ISODate,
  ids: string | readonly string[] | null = [],
): Leftovers | null {
  const left = leftoversOf(S, today)
  if (!left) return null
  const skip = new Set<string>(ids == null ? [] : typeof ids === 'string' ? [ids] : ids)
  const ex = left.ex.filter((x) => !skip.has(x.rid))
  if (!ex.length) return null
  const keep = new Set(ex.map((x) => x.rid))
  return { ...left, ex, routines: left.routines.filter((r) => keep.has(r.id)) }
}

/** Session entries for the leftovers, in their routine's order, each with its routine's `rid`. */
export function leadEntries(S: AppState, lead?: Pick<Leftovers, 'ex'> | null | undefined) {
  if (!lead?.ex?.length) return []
  const want = new Set(lead.ex.map((x) => `${x.rid}|${x.id}`))
  const rids = [...new Set(lead.ex.map((x) => x.rid))]
  return buildCombinedEntries(S, rids).entries.filter((e) => want.has(`${e.rid}|${e.id}`))
}
