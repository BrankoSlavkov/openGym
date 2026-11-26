// What Home's plan card says about today and the shown week, read from the profile
// (migration-plan.md, C1: moved out of Home.tsx so the Solid parts share one reading). Pure.
import { effectiveRoutines, effectiveRoutineIds, nextTrainingDay } from '../../lib/history.ts'
import { isoOf, weekDayOffset, weekStartOf } from '../../lib/format.ts'
import { queueOf, queueView, pinState } from '../../lib/queue.ts'
import { scheduleModeOf } from '../../lib/rotation.ts'
import { dayNoteOf } from '../../lib/day-notes.ts'
import type { ProfileState } from '../../store/useStore.ts'

/** Today's row: the day's routines, whether it was rescheduled, and what was logged. */
export function todayOf(S: ProfileState, today: string) {
  // A weekday can hold several routines. `routines` is the whole day; `routine` is the first,
  // kept for the one-routine glyph. The derived session name joins them (§9).
  const routines = effectiveRoutines(S, today)
  const routine = routines[0] || null
  const name = routines.map((r) => r.name).join(' + ')
  // A fulfilled pin (a coach session pinned to today and since done) reads as no override.
  const rescheduled = S.dayPlan[today] !== undefined && pinState(S, S.dayPlan[today]) !== 'done'
  // The last session logged for today, if any: what the row reports instead of asking you to start
  // the one you already did. Last wins, so a second session names itself. Only once today's plan is
  // covered, though: a freestyle session on a planned day, or the rotation's first session done when
  // its next one is today's too, leaves the row offering what is still to do, as Start and the
  // progress row already do. A queue session is never "covered" by an earlier workout: the queue
  // only names one it does not count as done yet.
  const loggedToday = S.workouts.filter((w) => w.d === today)
  const queueIds = queueOf(S)?.ids || []
  const covered = (id: string) =>
    !queueIds.includes(id) &&
    loggedToday.some((w) => (Array.isArray(w.routineIds) ? w.routineIds : [w.routineId]).includes(id))
  const done = (routines.every((r) => covered(r.id)) && loggedToday.at(-1)) || null
  // This card shows the queue's progress row for a live queue, or, with Rotation chosen and nothing
  // built yet (S.scheduleMode), an empty state. A planner-written queue (no rotationId) still names
  // its weekday when it hasn't started yet; our own rotation has no weekday of its own
  // (lib/rotation.js), so naming one here would be the fixed-week model leaking in.
  const queue = queueView(S, today)
  const rotating = scheduleModeOf(S) === 'rotation'
  const liveQ = queueOf(S)
  const plannerQueue = !!queue && !liveQ?.rotationId
  // Ownership, not mere presence of a rotationId: a stale id left over from a rebuilt rotation
  // would otherwise still read as "this app manages it" (lib/rotation.js).
  const managedQueue = !!liveQ && !!S.rotation && liveQ.rotationId === S.rotation.id
  // On a rest day, saying when you train next beats leaving the row as a full stop.
  const next = !S.active && !routines.length && !(rotating && !plannerQueue) ? nextTrainingDay(S, today) : null
  return { routines, routine, name, rescheduled, done, hasQueue: !!queue, rotating, managedQueue, next }
}

export type TodayInfo = ReturnType<typeof todayOf>

/** One day of the week strip: its date, and the dot that says how it went or what is planned. */
export interface StripDay {
  iso: string
  weekday: number
  date: number
  dot: string
}

/** The seven days of the week `offset` weeks from this one, starting on the profile's first weekday. */
export function weekStrip(S: ProfileState, offset: number, now = new Date()) {
  // The first day of the shown week. Named for the role, not for Monday: which day that is is the setting.
  const start = new Date(now)
  start.setDate(now.getDate() - weekDayOffset(now.getDay(), weekStartOf(S)) + offset * 7)
  const doneDays = new Set(S.workouts.map((w) => w.d))
  const days: StripDay[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    const iso = isoOf(d)
    const eff = effectiveRoutineIds(S, iso).length > 0,
      ovr = S.dayPlan[iso] !== undefined,
      done = doneDays.has(iso)
    // A day off with a note (#261) reads as excused, not as a plan that went by.
    const dot = done ? ' done' : dayNoteOf(S, iso) ? ' noted' : ovr && eff ? ' ovr' : eff ? ' plan' : ''
    days.push({ iso, weekday: d.getDay(), date: d.getDate(), dot })
  }
  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  const month = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short' })
  const label = offset === 0 ? 'This week' : `${start.getDate()} ${month(start)} – ${end.getDate()} ${month(end)}`
  return { days, label }
}
