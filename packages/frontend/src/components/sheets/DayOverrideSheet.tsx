import { useStore } from '../../store/useStore.ts'
import { fmtDate, todayISO, exCount } from '../../lib/format.ts'
import { effectiveRoutineIds } from '../../lib/history.ts'
import Icon from '../Icon.tsx'
import { Button } from '../ui.tsx'
import { glyphOf } from '../../lib/glyphs.ts'
import { tappable } from '../../lib/use-sheet-keyboard.ts'
import { deriveSessionName } from '../../lib/session-merge.ts'
import { workoutsOn } from '../../lib/backfill.ts'
import { recoveryOn } from '../../lib/recovery-sessions.ts'
import { recoverySheet, RecoveryRow } from '../RecoverySheet.tsx'
import { activitiesOn } from '../../lib/activities.ts'
import { activitySheet, ActivityRow } from '../ActivitySheet.tsx'
import { queueRemaining, pinState } from '../../lib/queue.ts'
import { DAY_NOTE_LABEL, DAY_NOTE_ICON, dayNoteOf, canNoteDay } from '../../lib/day-notes.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { dayNoteSheet } from './solid-sheets-lazy.ts'
import { logPastWorkoutSheet } from './LogPastWorkout.tsx'
import { toast, ui, update } from './shared/store.ts'

/* ============================ day override / assign ============================ */
function DayOverride({ iso, close }: { iso: string; close: () => void }) {
  const st = useStore((s) => s.S)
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
  // A planned day in the past with nothing logged was missed — or trained and never logged,
  // like a run you forgot to start the app for (#284). Logging it opens "Log a past workout" on
  // that date with the day's routines picked, where the time and the duration can still change.
  const missed = iso < todayISO() && effIds.length > 0 && !workoutsOn(st, iso).length
  const logIt = () => {
    close()
    logPastWorkoutSheet({ iso, routineIds: effIds })
  }
  // A note on a day off (#261, lib/day-notes.ts): offered on today and past days with nothing
  // logged, kept in view on any day that already has one. Quiet on purpose: a row, not a button.
  const note = dayNoteOf(st, iso)
  const recs = recoveryOn(st, iso)
  const acts = activitiesOn(st, iso)
  const canNote = !!note || (canNoteDay(iso) && !workoutsOn(st, iso).length)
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
    .filter((e): e is [string, string] => typeof e[1] === 'string' && e[0] >= todayISO() && remaining.includes(e[1]))
    .sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))
    .reduce<Record<string, string>>((m, [d, id]) => (m[id] ? m : { ...m, [id]: d }), {})
  const set = (v: string) => {
    update((s) => {
      if (!v) delete s.dayPlan[iso]
      else s.dayPlan[iso] = v
    })
    close()
    toast(
      v === ''
        ? 'Back to weekly plan'
        : v === 'rest'
          ? `${fmtDate(iso)} set to rest`
          : `${st.routines.find((r) => r.id === v)?.name} planned for ${fmtDate(iso)}`,
    )
  }
  const row = (r: Routine) => (
    <div key={r.id} className="item" {...tappable(() => set(r.id))}>
      <span className="lrow-i">
        <Icon name={glyphOf(r.emoji)} />
      </span>
      <div className="grow">
        <div className="tt">{r.name}</div>
        <div className="ss">
          {((on) => (on && on !== iso ? fmtDate(on, true) : exCount(r.ex.length)))(pinnedOn[r.id])}
        </div>
      </div>
      {effIds.includes(r.id) && <Icon name="check" className="accent" />}
    </div>
  )
  return (
    <>
      <h3>{fmtDate(iso, true)}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Weekly plan: {weeklyNames.length ? deriveSessionName(weeklyNames) : 'Rest'}
        {changed && <span style={{ color: 'var(--orange-ink)' }}> · changed for this day</span>}
        <br />
        Sick, missed a day or want a different session? Pick what to train instead.
      </div>
      {missed && (
        <div style={{ marginBottom: 14 }}>
          <Button variant="primary" icon="checkCircle" onClick={logIt}>
            Log this workout
          </Button>
        </div>
      )}
      {canNote && (
        <div className="day-note" style={{ marginBottom: 14 }}>
          <div className="item day-note-row" {...tappable(() => dayNoteSheet(iso))}>
            <span className="lrow-i" style={{ background: 'var(--surface-3)' }}>
              <Icon name={note?.tag ? DAY_NOTE_ICON[note.tag] : 'note'} />
            </span>
            <div className="grow">
              {note ? (
                <>
                  <div className="tt">{note.tag ? DAY_NOTE_LABEL[note.tag] : 'Day note'}</div>
                  {note.text && (
                    <div className="ss" style={{ whiteSpace: 'pre-wrap' }}>
                      {note.text}
                    </div>
                  )}
                </>
              ) : (
                <div className="tt">Add a note for this day</div>
              )}
            </div>
            <Icon name={note ? 'pencil' : 'plus'} className="chev" />
          </div>
        </div>
      )}
      {/* Activities on this day (lib/activities.ts): a run, a match. Logged by hand here too. */}
      {(acts.length > 0 || iso <= todayISO()) && (
        <div className="day-note day-recov" style={{ marginBottom: 14 }}>
          {acts.map((a) => (
            <ActivityRow key={a.id} a={a} showDate={false} />
          ))}
          {iso <= todayISO() && (
            <div
              className="item act-row"
              {...tappable(() => {
                close()
                activitySheet({ day: iso })
              })}
            >
              <span className="lrow-i act-i" aria-hidden="true">
                <Icon name="figureRun" />
              </span>
              <div className="grow">
                <div className="tt">Log an activity</div>
                <div className="ss">A run, a ride, a match</div>
              </div>
              <Icon name="plus" className="chev" />
            </div>
          )}
        </div>
      )}
      {/* Recovery sessions on this day (lib/recovery-sessions.ts), and a way to log one on a past day or today. */}
      {(recs.length > 0 || iso <= todayISO()) && (
        <div className="day-note day-recov" style={{ marginBottom: 14 }}>
          {recs.map((r) => (
            <RecoveryRow key={r.id} r={r} showDate={false} />
          ))}
          {iso <= todayISO() && (
            <div
              className="item rec-row"
              {...tappable(() => {
                close()
                recoverySheet({ day: iso })
              })}
            >
              <span className="lrow-i rec-i" aria-hidden="true">
                <Icon name="sparkles" />
              </span>
              <div className="grow">
                <div className="tt">Log recovery</div>
                <div className="ss">Sauna, ice bath, massage, mobility</div>
              </div>
              <Icon name="plus" className="chev" />
            </div>
          )}
        </div>
      )}
      {coach.length > 0 && (
        <>
          <h4 className="sec" style={{ marginTop: 0 }}>
            {ownLoop ? 'Your loop' : 'Coach week'}
          </h4>
          <div className="list" style={{ marginBottom: 8 }}>
            {coach.map(row)}
          </div>
        </>
      )}
      <div className="list">
        {st.routines.filter((r) => !remaining.includes(r.id)).map(row)}
        <div className="item" {...tappable(() => set('rest'))}>
          <span className="lrow-i" style={{ background: 'var(--surface-3)' }}>
            <Icon name="moon" />
          </span>
          <div className="grow">
            <div className="tt">Rest / skip this day</div>
          </div>
          {effIds.length === 0 && <Icon name="check" className="accent" />}
        </div>
        {hasOvr && (
          <div className="item" {...tappable(() => set(''))}>
            <span className="lrow-i" style={{ background: 'var(--surface-3)' }}>
              <Icon name="reset" />
            </span>
            <div className="grow">
              <div className="tt">Back to weekly plan</div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
export const dayOverrideSheet = (iso: string) => ui().openSheet((close) => <DayOverride iso={iso} close={close} />)
