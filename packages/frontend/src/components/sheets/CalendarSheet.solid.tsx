/** @jsxImportSource @solidjs/web */
/* ============================ calendar ============================ */
// The training calendar (migration-plan.md, B2; was CalendarSheet.tsx): a month of days with their
// dots (calendar/calendar-model.ts), the month's totals and legend. With Motivation on and a workout
// to count, the streak's week by week (components/StreakCalendar.tsx, still React, in islands): a
// mark at the end of each row, the frozen weeks washed, one tapped week explained.
import { createMemo, createSignal, Show, untrack } from 'solid-js'
import { dayNoteOf } from '../../lib/day-notes.ts'
import { activityDays } from '../../lib/activities.ts'
import type { Workout } from '../../lib/domain-types.ts'
import { fmtDur, fmtVol, MONTHS_LONG, todayISO, weekKey, weekStartOf } from '../../lib/format.ts'
import { isOn } from '../../lib/modules.ts'
import { recoveryDays } from '../../lib/recovery-sessions.ts'
import { streakWeeks } from '../../lib/streak-explain.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { createDepsMemo } from '../../solid/create-deps-memo.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { useStore } from '../../store/useStore.ts'
import Icon from '../Icon.solid.tsx'
import { type DayCell, monthCells, monthHas, monthPrefix, monthTotals } from './calendar/calendar-model.ts'
import CalendarGrid from './calendar/CalendarGrid.solid.tsx'
import CalendarLegend from './calendar/CalendarLegend.solid.tsx'
import DayWorkouts from './calendar/DayWorkouts.solid.tsx'
import { dayOverrideSheet } from './DayOverrideSheet.solid.tsx'
import { StreakLegend, StreakSummary, WeekNote } from './shared/react-sheet-parts.ts'
import { workoutDetailSheet } from './workout-detail/WorkoutDetailSheet.solid.tsx'

// A day as 'YYYY-MM-DD' is read at local noon: new Date('2026-09-01') is UTC midnight, which is
// still August west of UTC, so a tap on the 1st in Stats opened the month before (found by the
// weekly run in America/Los_Angeles, .github/workflows/audit.yml).
const monthOf = (start?: string | null) => {
  const d = start ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(start) ? start + 'T12:00:00' : start) : new Date()
  return { y: d.getFullYear(), mo: d.getMonth() }
}

function Calendar(props: { start?: string | null; close: () => void; help?: boolean }) {
  const st = useStore.select((s) => s.S)
  const streakOn = createMemo(() => isOn(st(), 'motivation') && st().workouts.length > 0)
  const weeks = createDepsMemo(
    () => {
      const s = st()
      return [
        streakOn(),
        s.workouts,
        s.weekStart,
        s.streakRule,
        s.recoverySessions,
        s.recoveryStreak,
        s.activities,
        s.activityStreak,
      ]
    },
    () => (streakOn() ? streakWeeks(st()) : null),
  )
  // Days with a sauna, an ice bath, a massage (lib/recovery-sessions.ts): a teal dot of their own.
  const recDays = createDepsMemo(
    () => [st().recoverySessions],
    () => recoveryDays(st()),
  )
  // Days with a run or a match (lib/activities.ts): a blue dot of their own.
  const actDays = createDepsMemo(
    () => [st().activities],
    () => activityDays(st()),
  )
  const [selWk, setSelWkRaw] = createSignal<string | null>(null)
  // A tapped missed planned day (its line in WeekNote); a week and a day are never both picked.
  const [selDay, setSelDay] = createSignal<string | null>(null)
  const setSelWk = (wk: string | null) => {
    setSelDay(null)
    setSelWkRaw(wk)
  }
  const today = todayISO()
  const [cur, setCur] = createSignal(untrack(() => monthOf(props.start)))
  const move = (n: number) => {
    const d = new Date(cur().y, cur().mo + n, 1)
    setCur({ y: d.getFullYear(), mo: d.getMonth() })
  }
  const ws = () => weekStartOf(st())
  const cells = createMemo(() =>
    monthCells(st(), { ...cur(), today, recDays: recDays(), actDays: actDays(), weeks: weeks() }),
  )
  const totals = createMemo(() => monthTotals(st(), cur().y, cur().mo))
  const notesShown = createMemo(() => {
    const prefix = monthPrefix(cur().y, cur().mo)
    return Object.keys(st().dayNotes || {}).some((k) => k.startsWith(prefix) && dayNoteOf(st(), k))
  })
  const noteEntry = () => {
    const w = weeks()
    const day = selDay()
    const wk = selWk()
    return w ? (day ? w.log.get(weekKey(day, ws())) : wk ? w.log.get(wk) : null) : null
  }
  const openDay = (iso: string) => {
    props.close()
    dayOverrideSheet(iso)
  }
  const onDay = (cell: DayCell) => {
    // With the streak shown, a missed planned day first says what it meant; its line has the way in.
    if (cell.missed && weeks()) {
      setSelWkRaw(null)
      setSelDay(selDay() === cell.iso ? null : cell.iso)
      return
    }
    const list = cell.ws
    if (!list) {
      openDay(cell.iso)
      return
    }
    props.close()
    const only = list.length === 1 ? list[0] : undefined
    if (only) {
      workoutDetailSheet(only)
      return
    }
    openSolidSheet((c2) => (
      <DayWorkouts
        iso={cell.iso}
        ws={list}
        onPick={(w: Workout) => {
          c2()
          workoutDetailSheet(w)
        }}
      />
    ))
  }
  return (
    <>
      <Show when={weeks()}>
        {(w) => <ReactIsland component={StreakSummary} props={{ info: w().info, help: props.help ?? false }} />}
      </Show>
      <div class="row between" style={{ 'margin-bottom': '2px' }}>
        <button class="iconbtn" onClick={() => move(-1)} aria-label="Previous month">
          <Icon name="chevronLeft" />
        </button>
        <h3 style={{ margin: '0' }}>
          {MONTHS_LONG[cur().mo]} {cur().y}
        </h3>
        <button class="iconbtn" onClick={() => move(1)} aria-label="Next month">
          <Icon name="chevronRight" />
        </button>
      </div>
      <div class="small muted" style={{ 'text-align': 'center' }}>
        {totals().n
          ? `${totals().n === 1 ? `${totals().n} workout` : `${totals().n} workouts`} · ${fmtDur(totals().ms)} · ${fmtVol(totals().vol, st().unit)}`
          : 'No workouts this month'}
      </div>
      <CalendarGrid
        cells={cells()}
        ws={ws()}
        streak={!!weeks()}
        selDay={selDay()}
        selWk={selWk()}
        onDay={onDay}
        onSelectWeek={setSelWk}
      />
      <CalendarLegend
        notes={notesShown()}
        recovery={monthHas(recDays(), cur().y, cur().mo)}
        sport={monthHas(actDays(), cur().y, cur().mo)}
      />
      <Show when={weeks()}>
        <ReactIsland component={StreakLegend} />
        <ReactIsland
          component={WeekNote}
          props={{ wk: selWk(), day: selDay(), entry: noteEntry(), onOpenDay: openDay }}
        />
      </Show>
      <div class="small dim" style={{ 'text-align': 'center', 'margin-top': '10px' }}>
        Tap a trained day for details · tap any other day to plan a session
      </div>
    </>
  )
}

// `help` opens the streak's how-to even after "Got it" (Stats → the streak card's link).
export const calendarSheet = (start?: string | null, { help = false }: { help?: boolean } = {}) =>
  openSolidSheet((close) => <Calendar start={start} close={close} help={help} />)
