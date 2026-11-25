import { useMemo, useState, type ReactNode } from 'react'
import { useStore } from '../../store/useStore.ts'
import {
  fmtDate,
  fmtVol,
  fmtDur,
  todayISO,
  DAYS,
  weekOrder,
  weekStartOf,
  weekKey,
  weekDayOffset,
  MONTHS_LONG,
} from '../../lib/format.ts'
import { effectiveRoutineIds, workoutDay, sessionVolume } from '../../lib/history.ts'
import Icon from '../Icon.tsx'
import { streakWeeks } from '../../lib/streak-explain.ts'
import { recoveryDays } from '../../lib/recovery-sessions.ts'
import { activityDays } from '../../lib/activities.ts'
import { StreakSummary, StreakLegend, WeekMark, WeekNote } from '../StreakCalendar.tsx'
import { pinState } from '../../lib/queue.ts'
import { dayNoteOf, dayNoteLine } from '../../lib/day-notes.ts'
import { isOn } from '../../lib/modules.ts'
import type { Workout } from '../../lib/domain-types.ts'
import { dayOverrideSheet } from './DayOverrideSheet.tsx'
import { ui } from './shared/store.ts'
import { workoutDetailSheet } from './WorkoutDetailSheet.tsx'
import { WorkoutRow } from './WorkoutRow.tsx'

/* ============================ calendar ============================ */
function Calendar({ start, close, help = false }: { start?: string | null; close: () => void; help?: boolean }) {
  const st = useStore((s) => s.S)
  // The streak's week by week (components/StreakCalendar.tsx), with Motivation on and a workout
  // to count: a mark at the end of each row, the frozen weeks washed, one tapped week explained.
  const streakOn = isOn(st, 'motivation') && st.workouts.length > 0
  const weeks = useMemo(
    () => (streakOn ? streakWeeks(st) : null),
    [
      streakOn,
      st.workouts,
      st.weekStart,
      st.streakRule,
      st.recoverySessions,
      st.recoveryStreak,
      st.activities,
      st.activityStreak,
    ],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  // Days with a sauna, an ice bath, a massage (lib/recovery-sessions.ts): a teal dot of their own.
  const recDays = useMemo(() => recoveryDays(st), [st.recoverySessions]) // eslint-disable-line react-hooks/exhaustive-deps
  // Days with a run or a match (lib/activities.ts): a blue dot of their own.
  const actDays = useMemo(() => activityDays(st), [st.activities]) // eslint-disable-line react-hooks/exhaustive-deps
  const [selWk, setSelWkRaw] = useState<string | null>(null)
  // A tapped missed planned day (its line in WeekNote); a week and a day are never both picked.
  const [selDay, setSelDay] = useState<string | null>(null)
  const setSelWk = (wk: string | null) => {
    setSelDay(null)
    setSelWkRaw(wk)
  }
  const today = todayISO()
  // A day as 'YYYY-MM-DD' is read at local noon: new Date('2026-09-01') is UTC midnight, which is
  // still August west of UTC, so a tap on the 1st in Stats opened the month before (found by the
  // weekly run in America/Los_Angeles, .github/workflows/audit.yml).
  const [cur, setCur] = useState(() => {
    const d = start ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(start) ? start + 'T12:00:00' : start) : new Date()
    d.setDate(1)
    return d
  })
  const y = cur.getFullYear(),
    mo = cur.getMonth()
  const byDay: Record<string, Workout[]> = {}
  st.workouts.forEach((w) => {
    const day = workoutDay(w)
    if (day) (byDay[day] = byDay[day] || []).push(w)
  })
  // Which column the 1st sits in, and therefore how many blanks come before it.
  const ws = weekStartOf(st)
  const startOffset = weekDayOffset(new Date(y, mo, 1).getDay(), ws)
  const daysIn = new Date(y, mo + 1, 0).getDate()
  const monthWs = st.workouts.filter((w) => workoutDay(w)?.startsWith(y + '-' + String(mo + 1).padStart(2, '0')))
  const monthVol = monthWs.reduce((a, w) => a + sessionVolume(w, st), 0)
  const monthMs = monthWs.reduce((a, w) => a + Math.max(0, Number(w.end || w.start) - Number(w.start)), 0)
  const cells: ReactNode[] = []
  for (let i = 0; i < startOffset; i++) cells.push(<div key={'e' + i} />)
  for (let d = 1; d <= daysIn; d++) {
    const iso = y + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0')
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
    const dotCls = ws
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
    const frozenDay = !!wkOf && weeks?.log.get(wkOf)?.s === 'frozen'
    const excusedDay = !!wkOf && weeks?.log.get(wkOf)?.s === 'excused'
    cells.push(
      <button
        key={d}
        className={
          'cal-d' +
          (ws ? ' has' : '') +
          (note ? ' noted' : '') +
          (missed ? ' missed' : '') +
          (selDay === iso ? ' sel-day' : '') +
          (frozenDay ? ' wk-frozen' : '') +
          (excusedDay ? ' wk-excused' : '') +
          (iso === today ? ' today' : '')
        }
        title={note ? dayNoteLine(note) : undefined}
        aria-pressed={missed && weeks ? selDay === iso : undefined}
        aria-label={missed ? fmtDate(iso, true) + ': ' + 'Missed plan' : undefined}
        onClick={() => {
          // With the streak shown, a missed planned day first says what it meant; its line has the way in.
          if (missed && weeks) {
            setSelWkRaw(null)
            setSelDay(selDay === iso ? null : iso)
            return
          }
          if (!ws) {
            close()
            dayOverrideSheet(iso)
            return
          }
          const only = ws.length === 1 ? ws[0] : undefined
          if (only) {
            close()
            workoutDetailSheet(only)
            return
          }
          close()
          ui().openSheet((c2) => (
            <>
              <h3>{fmtDate(iso, true)}</h3>
              <div className="list">
                {ws.map((w) => (
                  <WorkoutRow
                    key={w.id}
                    w={w}
                    onClick={() => {
                      c2()
                      workoutDetailSheet(w)
                    }}
                  />
                ))}
              </div>
            </>
          ))
        }}
      >
        <span>{d}</span>
        <i className={dotCls} />
      </button>,
    )
    // The week's mark closes its row (the last row too, short as it may be: it sits in column 8).
    if (weeks && wkOf && ((startOffset + d) % 7 === 0 || d === daysIn)) {
      cells.push(
        <WeekMark
          key={'w' + wkOf}
          wk={wkOf}
          entry={weeks.log.get(wkOf)}
          selected={selWk === wkOf}
          onSelect={setSelWk}
        />,
      )
    }
  }
  return (
    <>
      {weeks && <StreakSummary info={weeks.info} help={help} />}
      <div className="row between" style={{ marginBottom: 2 }}>
        <button className="iconbtn" onClick={() => setCur(new Date(y, mo - 1, 1))} aria-label="Previous month">
          <Icon name="chevronLeft" />
        </button>
        <h3 style={{ margin: 0 }}>
          {MONTHS_LONG[mo]} {y}
        </h3>
        <button className="iconbtn" onClick={() => setCur(new Date(y, mo + 1, 1))} aria-label="Next month">
          <Icon name="chevronRight" />
        </button>
      </div>
      <div className="small muted" style={{ textAlign: 'center' }}>
        {monthWs.length
          ? `${monthWs.length === 1 ? `${monthWs.length} workout` : `${monthWs.length} workouts`} · ${fmtDur(monthMs)} · ${fmtVol(monthVol, st.unit)}`
          : 'No workouts this month'}
      </div>
      <div className={'cal-grid' + (weeks ? ' with-wk' : '')}>
        {weekOrder(ws).map((d) => (
          <div key={d} className="cal-h">
            {DAYS[d]}
          </div>
        ))}
        {weeks && <div className="cal-h" aria-hidden="true" />}
        {cells}
      </div>
      <div className="cal-legend">
        <span>
          <i style={{ background: 'var(--acc)' }} />
          Trained
        </span>
        <span>
          <i style={{ background: 'var(--label-3)' }} />
          Planned
        </span>
        <span>
          <i style={{ background: 'var(--orange)' }} />
          Rescheduled
        </span>
        <span>
          <i className="miss" />
          Missed plan
        </span>
        {Object.keys(st.dayNotes || {}).some(
          (k) => k.startsWith(y + '-' + String(mo + 1).padStart(2, '0')) && dayNoteOf(st, k),
        ) && (
          <span>
            <i style={{ background: 'var(--indigo)' }} />
            Day note
          </span>
        )}
        {[...recDays].some((k) => k.startsWith(y + '-' + String(mo + 1).padStart(2, '0'))) && (
          <span>
            <i style={{ background: 'var(--teal)' }} />
            Recovery
          </span>
        )}
        {[...actDays].some((k) => k.startsWith(y + '-' + String(mo + 1).padStart(2, '0'))) && (
          <span>
            <i style={{ background: 'var(--blue)' }} />
            Sport
          </span>
        )}
      </div>
      {weeks && (
        <>
          <StreakLegend />
          <WeekNote
            wk={selWk}
            day={selDay}
            entry={selDay ? weeks.log.get(weekKey(selDay, weekStartOf(st))) : selWk ? weeks.log.get(selWk) : null}
            onOpenDay={(iso) => {
              close()
              dayOverrideSheet(iso)
            }}
          />
        </>
      )}
      <div className="small dim" style={{ textAlign: 'center', marginTop: 10 }}>
        Tap a trained day for details · tap any other day to plan a session
      </div>
    </>
  )
}
// `help` opens the streak's how-to even after "Got it" (Stats → the streak card's link).
export const calendarSheet = (start?: string | null, { help = false }: { help?: boolean } = {}) =>
  ui().openSheet((close) => <Calendar start={start} close={close} help={help} />)
