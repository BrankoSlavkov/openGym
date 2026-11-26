// What the day sheet shows for one date, read from the profile (migration-plan.md, B2; was inline in
// DayOverrideSheet.tsx). Plain, so the Solid sheet only draws it.
import type { ProfileState } from '../../../store/useStore.ts'
import type { Routine } from '../../../lib/domain-types.ts'
import { effectiveRoutineIds } from '../../../lib/history.ts'
import { workoutsOn } from '../../../lib/backfill.ts'
import { recoveryOn } from '../../../lib/recovery-sessions.ts'
import { activitiesOn } from '../../../lib/activities.ts'
import { queueRemaining, pinState } from '../../../lib/queue.ts'
import { canNoteDay, dayNoteOf } from '../../../lib/day-notes.ts'

export function dayOverrideView(st: ProfileState, iso: string, today: string) {
  const hasOvr = st.dayPlan[iso] !== undefined
  // A fulfilled pin (a coach session pinned here and since done) reads as no override, as it does
  // everywhere else — the row to clear the leftover entry stays.
  const changed = hasOvr && pinState(st, st.dayPlan[iso]) !== 'done'
  // The plan the day would have without its override — the weekday's routines, and in a coach
  // week the queue's session for the day in front of them, same as the Home row shows.
  const { [iso]: _ovr, ...noOvr } = st.dayPlan
  const weeklyNames = effectiveRoutineIds({ ...st, dayPlan: noOvr }, iso)
    .map((id) => st.routines.find((r) => r.id === id)?.name)
    .filter((n): n is string => !!n)
  // A weekday can hold several routines; the per-date override stays single-pick, so picking
  // one here collapses a combined day to it (docs/dev/COMBINE_ROUTINES.md §8). The check marks
  // show everything currently planned for the day.
  const effIds = effectiveRoutineIds(st, iso)
  const logged = workoutsOn(st, iso).length > 0
  // A planned day in the past with nothing logged was missed — or trained and never logged,
  // like a run you forgot to start the app for (#284). Logging it opens "Log a past workout" on
  // that date with the day's routines picked, where the time and the duration can still change.
  const missed = iso < today && effIds.length > 0 && !logged
  // A note on a day off (#261, lib/day-notes.ts): offered on today and past days with nothing
  // logged, kept in view on any day that already has one. Quiet on purpose: a row, not a button.
  const note = dayNoteOf(st, iso)
  const canNote = !!note || (canNoteDay(iso) && !logged)
  // The coach week's sessions still to do come first, in slot order: picking one here pins it
  // to this day — the same per-date override, read back by queueNext (lib/queue.ts). A session
  // already pinned to another day says so in place of its exercise count. Done sessions and
  // your own routines follow in the plain list.
  const remaining = queueRemaining(st)
  // Your own rotation's pass (its rotationId matches the saved rotation) is your loop, not a coach's week.
  const ownLoop = !!st.queue && !!st.rotation && st.queue.rotationId === st.rotation.id
  const coach = remaining.map((id) => st.routines.find((r) => r.id === id)).filter((r): r is Routine => !!r)
  // Active pins straight from the plan (earliest day per session, today or later) — not the
  // row's 'pinned' items, which leave out the session pinned to today itself.
  const pinnedOn = Object.entries(st.dayPlan)
    .filter((e): e is [string, string] => typeof e[1] === 'string' && e[0] >= today && remaining.includes(e[1]))
    .sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))
    .reduce<Record<string, string>>((m, [d, id]) => (m[id] ? m : { ...m, [id]: d }), {})
  return {
    hasOvr,
    changed,
    weeklyNames,
    effIds,
    missed,
    note,
    canNote,
    recs: recoveryOn(st, iso),
    acts: activitiesOn(st, iso),
    ownLoop,
    coach,
    plain: st.routines.filter((r) => !remaining.includes(r.id)),
    pinnedOn,
    /** Today or a past day: activities and recovery can be logged on it. */
    loggable: iso <= today,
  }
}
export type DayOverrideView = ReturnType<typeof dayOverrideView>
