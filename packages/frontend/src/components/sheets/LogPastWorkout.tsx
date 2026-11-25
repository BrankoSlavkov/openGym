import { useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { fmtDate, todayISO, isoOf, uid } from '../../lib/format.ts'
import { navToWorkout } from '../../lib/nav.ts'
import { workoutMediaOf } from '../../lib/media-refs.ts'
import Stepper from '../Stepper.tsx'
import DateField from '../DateField.tsx'
import { Button, SelectRow, Row } from '../ui.tsx'
import { buildCombinedEntries, deriveSessionName } from '../../lib/session-merge.ts'
import { workoutsOn, backfillStart, historyAsOf } from '../../lib/backfill.ts'
import { MAX_DURATION_MIN, endsInFuture } from '../../lib/workout-date.ts'
import type { Workout, Routine } from '../../lib/domain-types.ts'
import { S, toast, ui, update } from './shared/store.ts'

/* ============================ log a past workout ============================ */
// The same screen as a live session, pointed at another day. `backfill` on the active
// session is what tells the workout screen to drop the clock and the rest timers, and tells
// the finish path to file the workout where its date belongs instead of at the end.
// `initial` is a missed day of the plan (#284): its date, and the routines planned for it. A
// combined day is offered as the one session it plans, next to each routine on its own.
const PLANNED_DAY = '__planned-day'
/** A missed day of the plan: its date and the routines planned for it. */
interface PastDay {
  iso: string
  routineIds?: string | string[]
}
const isPastDay = (v: unknown): v is PastDay => !!v && typeof v === 'object' && 'iso' in v && typeof v.iso === 'string'
function LogPastWorkout({ initial, close }: { initial: PastDay | null; close: () => void }) {
  const st = useStore((s) => s.S)
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const planned = [initial?.routineIds || []]
    .flat()
    .map((id) => st.routines.find((r) => r.id === id))
    .filter((r): r is Routine => !!r)
  const [date, setDate] = useState(initial?.iso || isoOf(yesterday))
  const [time, setTime] = useState('18:00')
  const [dur, setDur] = useState(60)
  const [routineId, setRoutineId] = useState(planned.length > 1 ? PLANNED_DAY : planned[0]?.id || '')
  const today = todayISO()
  const options = [
    { value: '', label: 'Freestyle' },
    ...(planned.length > 1 ? [{ value: PLANNED_DAY, label: deriveSessionName(planned.map((r) => r.name)) }] : []),
    ...st.routines.map((r) => ({ value: r.id, label: r.name })),
  ]

  const go = (replaceId: string | null) => {
    close()
    const routineIds = routineId === PLANNED_DAY ? planned.map((r) => r.id) : routineId ? [routineId] : []
    beginBackfill({ iso: date, time, durationMin: Math.max(1, dur), routineIds, replaceId })
  }
  const submit = () => {
    if (!date || date > today) {
      toast('Pick a day up to today')
      return
    }
    if (!(dur >= 1)) {
      toast('Enter how long it took (at least 1 minute).')
      return
    }
    if (dur > MAX_DURATION_MIN) {
      toast('That’s more than a day. Keep it to 24 hours or less.')
      return
    }
    if (endsInFuture(date, time, dur)) {
      toast('That’s still in the future. Try an earlier start.')
      return
    }
    const existing = workoutsOn(st, date)
    if (!existing.length) {
      go(null)
      return
    }
    ui().openSheet(
      (c) => (
        <SameDayChoice
          iso={date}
          existing={existing}
          close={c}
          onReplace={(id) => {
            c()
            go(id)
          }}
          onAdd={() => {
            c()
            go(null)
          }}
        />
      ),
      { kind: 'center' },
    )
  }

  return (
    <>
      <h3>Log a past workout</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Logged on the usual workout screen, without timers.
      </div>
      <Row icon="calendar" title="Date">
        <DateField compact value={date} max={today} onChange={setDate} label="Date" />
      </Row>
      <Row icon="clock" title="Start time">
        <input type="time" className="timef" value={time} onChange={(e) => setTime(e.target.value)} />
      </Row>
      <Stepper
        label="Duration"
        unit="min"
        value={dur}
        step={5}
        min={0}
        decimal={false}
        invalid={!(dur >= 1) || dur > MAX_DURATION_MIN}
        onChange={(v) => setDur(Math.round(v))}
      />
      {!(dur >= 1) && (
        <div className="small" style={{ color: 'var(--red)', marginTop: 6 }}>
          Enter how long it took (at least 1 minute).
        </div>
      )}
      {dur > MAX_DURATION_MIN && (
        <div className="small" style={{ color: 'var(--red)', marginTop: 6 }}>
          That’s more than a day. Keep it to 24 hours or less.
        </div>
      )}
      <div style={{ height: 8 }} />
      <SelectRow icon="dumbbell" title="Routine" value={routineId} options={options} onChange={setRoutineId} />
      <div style={{ height: 18 }} />
      <Button variant="primary" onClick={submit}>
        Continue
      </Button>
    </>
  )
}
// Three ways out when the day already has a workout. Replacing with several on that day means
// picking which one; the rest of the day is left alone. A workout with photos or videos says
// they come along.
interface SameDayChoiceProps {
  iso: string
  existing: Workout[]
  onReplace: (id: string | null) => void
  onAdd: () => void
  close: () => void
}
function SameDayChoice({ iso, existing, onReplace, onAdd, close }: SameDayChoiceProps) {
  return (
    <div style={{ textAlign: 'center', padding: '4px 0' }}>
      <h3 style={{ marginBottom: 8 }}>{fmtDate(iso, true)}</h3>
      <div className="muted" style={{ marginBottom: 18, lineHeight: 1.5 }}>
        There is already a workout on that day.
      </div>
      {existing.map((w) => {
        // Replacing re-logs the sets; the photos and videos move to the new record (completeBackfill).
        const n = workoutMediaOf(w, Infinity).length
        return (
          <div key={w.id} style={{ marginBottom: 8 }}>
            <button className="btn danger" onClick={() => onReplace(w.id ?? null)}>
              {existing.length > 1 ? 'Replace' + ' · ' + w.name : 'Replace'}
            </button>
            {n > 0 && (
              <div className="small dim samed-media" style={{ marginTop: 4 }}>
                {n === 1
                  ? 'Its photo or video moves to the new workout.'
                  : `Its ${n} photos or videos move to the new workout.`}
              </div>
            )}
          </div>
        )
      })}
      <button className="btn primary" onClick={onAdd}>
        Add as second workout
      </button>
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={close}>
        Cancel
      </Button>
    </div>
  )
}
// History's button hands this its click event; only a day from the plan counts as `initial`.
export function logPastWorkoutSheet(initial?: unknown) {
  if (S().active) {
    toast('Finish the current workout first.')
    return
  }
  const from = isPastDay(initial) ? initial : null
  ui().openSheet((close) => <LogPastWorkout initial={from} close={close} />)
}
// A backfilled session is built the way a live one is (buildCombinedEntries → buildPlannedEntry),
// so its entries carry the same stamps: the routine list, per-entry rid and the plan, no
// top-level routineId. One routine from the picker, or every routine of a missed combined day.
// Only from the history before that day (historyAsOf): a session logged later must not hand its
// progression back to the day it skipped.
interface BackfillStart {
  iso: string
  time: string
  durationMin: number
  routineIds: string[]
  replaceId: string | null
}
function beginBackfill({ iso, time, durationMin, routineIds, replaceId }: BackfillStart) {
  const st = S()
  const start = backfillStart(iso, time)
  const past = historyAsOf(st, { d: iso, start, replaceId })
  const { entries, routineIds: rids, routines } = buildCombinedEntries(past, routineIds || [])
  update((s) => {
    s.active = {
      id: uid(),
      d: iso,
      start,
      routineIds: rids,
      name: (routines.length ? deriveSessionName(routines.map((r) => r.name)) : 'Freestyle') ?? undefined,
      bw: null,
      cur: 0,
      entries,
      backfill: { durationMin, replaceId: replaceId || null },
      // Same layout snapshot as a live session (see beginWorkout).
      workoutView: st.workoutView || 'cards',
    }
  })
  useUI.getState().stopRest()
  navToWorkout()
}
