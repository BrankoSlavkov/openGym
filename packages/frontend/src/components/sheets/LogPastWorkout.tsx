/** @jsxImportSource @solidjs/web */
/* ============================ log a past workout ============================ */
// The same screen as a live session, pointed at another day (log-past/begin-backfill.ts). `initial`
// is a missed day of the plan (#284): its date, and the routines planned for it. A combined day is
// offered as the one session it plans, next to each routine on its own. migration-plan.md, B4; was
// LogPastWorkout.tsx.
import { createMemo, createSignal, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { isoOf, todayISO } from '../../lib/format.ts'
import { deriveSessionName } from '../../lib/session-merge.ts'
import { workoutsOn } from '../../lib/backfill.ts'
import { MAX_DURATION_MIN, endsInFuture } from '../../lib/workout-date.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'
import DateField from '../DateField.solid.tsx'
import Stepper from '../Stepper.solid.tsx'
import { Row } from '../ui/list.solid.tsx'
import { SelectRow } from '../ui/select.solid.tsx'
import { beginBackfill } from './log-past/begin-backfill.ts'
import SameDayChoice from './log-past/SameDayChoice.solid.tsx'
import { S, toast } from './shared/store.ts'

const PLANNED_DAY = '__planned-day'
/** A missed day of the plan: its date and the routines planned for it. */
interface PastDay {
  iso: string
  routineIds?: string | string[]
}
const isPastDay = (v: unknown): v is PastDay => !!v && typeof v === 'object' && 'iso' in v && typeof v.iso === 'string'
const TOO_SHORT = 'Enter how long it took (at least 1 minute).'
const TOO_LONG = 'That’s more than a day. Keep it to 24 hours or less.'

function LogPastWorkout(props: { initial: PastDay | null; close: () => void }) {
  const routines = useStore.select((s) => s.S.routines)
  const planned = createMemo(() =>
    [props.initial?.routineIds || []]
      .flat()
      .map((id) => routines().find((r) => r.id === id))
      .filter((r): r is Routine => !!r),
  )
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const [date, setDate] = createSignal(props.initial?.iso || isoOf(yesterday))
  const [time, setTime] = createSignal('18:00')
  const [dur, setDur] = createSignal(60)
  const [routineId, setRoutineId] = createSignal(
    untrack(() => (planned().length > 1 ? PLANNED_DAY : planned()[0]?.id || '')),
  )
  const today = todayISO()
  const options = createMemo(() => [
    { value: '', label: 'Freestyle' },
    ...(planned().length > 1
      ? [{ value: PLANNED_DAY, label: deriveSessionName(planned().map((r) => r.name)) ?? '' }]
      : []),
    ...routines().map((r) => ({ value: r.id, label: r.name })),
  ])
  const tooShort = () => !(dur() >= 1)
  const tooLong = () => dur() > MAX_DURATION_MIN

  const go = (replaceId: string | null) => {
    props.close()
    const id = routineId()
    const routineIds = id === PLANNED_DAY ? planned().map((r) => r.id) : id ? [id] : []
    beginBackfill({ iso: date(), time: time(), durationMin: Math.max(1, dur()), routineIds, replaceId })
  }
  const submit = () => {
    if (!date() || date() > today) return toast('Pick a day up to today')
    if (tooShort()) return toast(TOO_SHORT)
    if (tooLong()) return toast(TOO_LONG)
    if (endsInFuture(date(), time(), dur())) return toast('That’s still in the future. Try an earlier start.')
    const existing = workoutsOn(S(), date())
    if (!existing.length) return go(null)
    openSolidSheet(
      (c) => (
        <SameDayChoice
          iso={date()}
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
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Logged on the usual workout screen, without timers.
      </div>
      <Row icon="calendar" title="Date">
        <DateField compact value={date()} max={today} onChange={setDate} label="Date" />
      </Row>
      <Row icon="clock" title="Start time">
        <input type="time" class="timef" value={time()} onInput={(e) => setTime(e.currentTarget.value)} />
      </Row>
      <Stepper
        label="Duration"
        unit="min"
        value={dur()}
        step={5}
        min={0}
        decimal={false}
        invalid={tooShort() || tooLong()}
        onChange={(v) => setDur(Math.round(v))}
      />
      <Show when={tooShort()}>
        <div class="small" style={{ color: 'var(--red)', 'margin-top': '6px' }}>
          {TOO_SHORT}
        </div>
      </Show>
      <Show when={tooLong()}>
        <div class="small" style={{ color: 'var(--red)', 'margin-top': '6px' }}>
          {TOO_LONG}
        </div>
      </Show>
      <div style={{ height: '8px' }} />
      <SelectRow icon="dumbbell" title="Routine" value={routineId()} options={options()} onChange={setRoutineId} />
      <div style={{ height: '18px' }} />
      <Button variant="primary" onClick={submit}>
        Continue
      </Button>
    </>
  )
}

// History's button hands this its click event; only a day from the plan counts as `initial`.
export function logPastWorkoutSheet(initial?: unknown) {
  if (S().active) {
    toast('Finish the current workout first.')
    return
  }
  const from = isPastDay(initial) ? initial : null
  openSolidSheet((close) => <LogPastWorkout initial={from} close={close} />)
}
