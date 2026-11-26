// The training calendar's month, read from the profile (migration-plan.md, B2; was inline in
// CalendarSheet.tsx): one cell per day with its dot, blanks before the 1st, and with the streak shown
// the week's mark closing each row. Plain, so the Solid sheet only draws it.
import type { ProfileState } from '../../../store/useStore.ts'
import type { Workout } from '../../../lib/domain-types.ts'
import { sessionVolume, effectiveRoutineIds, workoutDay } from '../../../lib/history.ts'
import { weekDayOffset, weekKey, weekStartOf } from '../../../lib/format.ts'
import { pinState } from '../../../lib/queue.ts'
import { dayNoteLine, dayNoteOf } from '../../../lib/day-notes.ts'
import type { streakWeeks } from '../../../lib/streak-explain.ts'

export type Weeks = ReturnType<typeof streakWeeks>
type WeekLog = NonNullable<ReturnType<Weeks['log']['get']>>

export interface DayCell {
  kind: 'day'
  key: string
  d: number
  iso: string
  /** The workouts on the day, or undefined for none. */
  ws: Workout[] | undefined
  /** Planned, gone by, nothing logged: missed. */
  missed: boolean
  /** The classes that do not depend on what is selected. */
  cls: string
  dot: string
  title: string | undefined
}
export type Cell =
  | { kind: 'blank'; key: string }
  | DayCell
  | { kind: 'wk'; key: string; wk: string; entry: WeekLog | undefined }

const pad = (n: number) => String(n).padStart(2, '0')
export const monthPrefix = (y: number, mo: number) => y + '-' + pad(mo + 1)

export function workoutsByDay(st: ProfileState): Record<string, Workout[]> {
  const byDay: Record<string, Workout[]> = {}
  st.workouts.forEach((w) => {
    const day = workoutDay(w)
    if (day) (byDay[day] = byDay[day] || []).push(w)
  })
  return byDay
}

/** The month's line under its name: how many workouts, how long, how much. */
export function monthTotals(st: ProfileState, y: number, mo: number) {
  const monthWs = st.workouts.filter((w) => workoutDay(w)?.startsWith(monthPrefix(y, mo)))
  return {
    n: monthWs.length,
    vol: monthWs.reduce((a, w) => a + sessionVolume(w, st), 0),
    ms: monthWs.reduce((a, w) => a + Math.max(0, Number(w.end || w.start) - Number(w.start)), 0),
  }
}

export interface MonthInput {
  y: number
  mo: number
  today: string
  recDays: Set<string>
  actDays: Set<string>
  weeks: Weeks | null
}

export function monthCells(st: ProfileState, { y, mo, today, recDays, actDays, weeks }: MonthInput): Cell[] {
  const byDay = workoutsByDay(st)
  // Which column the 1st sits in, and therefore how many blanks come before it.
  const startOffset = weekDayOffset(new Date(y, mo, 1).getDay(), weekStartOf(st))
  const daysIn = new Date(y, mo + 1, 0).getDate()
  const cells: Cell[] = []
  for (let i = 0; i < startOffset; i++) cells.push({ kind: 'blank', key: 'e' + i })
  for (let d = 1; d <= daysIn; d++) {
    const iso = monthPrefix(y, mo) + '-' + pad(d)
    // A fulfilled pin (a coach session pinned here and since done) reads as no override, as it does everywhere else.
    const ws = byDay[iso],
      planned = effectiveRoutineIds(st, iso).length > 0,
      ovr = st.dayPlan[iso] !== undefined && pinState(st, st.dayPlan[iso]) !== 'done'
    // A day off with a note on it (#261) shows the note's dot instead of the plan's, and its
    // note as the tooltip; tapping it opens the day sheet, where the note is.
    const note = !ws && dayNoteOf(st, iso)
    // A planned day gone by without a workout is missed, not still planned (Discord 11-04: it
    // looked like a day still to come). Only the week counts for the streak; the day says so.
    const missed = !ws && !note && planned && iso < today
    // A trained day that was moved keeps a hint of the orange (index.css .cal-d i.moved).
    const moved = !!ws && ovr && st.dayPlan[iso] !== 'rest'
    const rec = !ws && recDays.has(iso)
    const act = !ws && actDays.has(iso)
    const dot = ws
      ? moved
        ? 'done moved'
        : 'done'
      : note
        ? 'noted'
        : act
          ? 'sport'
          : rec
            ? 'recov'
            : missed
              ? 'miss'
              : ovr && planned
                ? 'ovr'
                : planned
                  ? 'plan'
                  : ''
    const wkOf = weeks ? weekKey(iso, weekStartOf(st)) : null
    const s = wkOf ? weeks?.log.get(wkOf)?.s : undefined
    const cls =
      'cal-d' +
      (ws ? ' has' : '') +
      (note ? ' noted' : '') +
      (missed ? ' missed' : '') +
      (s === 'frozen' ? ' wk-frozen' : '') +
      (s === 'excused' ? ' wk-excused' : '') +
      (iso === today ? ' today' : '')
    cells.push({ kind: 'day', key: 'd' + d, d, iso, ws, missed, cls, dot, title: note ? dayNoteLine(note) : undefined })
    // The week's mark closes its row (the last row too, short as it may be: it sits in column 8).
    if (weeks && wkOf && ((startOffset + d) % 7 === 0 || d === daysIn))
      cells.push({ kind: 'wk', key: 'w' + wkOf, wk: wkOf, entry: weeks.log.get(wkOf) })
  }
  return cells
}

/** Whether any day of the month is in `days` (a legend entry shows only then). */
export const monthHas = (days: Iterable<string>, y: number, mo: number) =>
  [...days].some((k) => k.startsWith(monthPrefix(y, mo)))
