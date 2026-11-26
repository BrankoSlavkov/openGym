import { useMemo } from 'react'
import { useStore } from '../../store/useStore.ts'
import { fmtDate, fmtNum, weekStartOf } from '../../lib/format.ts'
import LineChart from '../LineChart.tsx'
import Icon from '../Icon.tsx'
import {
  removeWeighIn,
  restoreWeighIn,
  readingsOf,
  readingTime,
  allReadings,
  dailyModeOf,
} from '../../lib/weigh-ins.ts'
import { weeklyWeights } from '../../lib/bodyweight.ts'
import type { WeighIn, WeightUnit } from '../../lib/domain-types.ts'
import { bwSheet } from './BwSheet.tsx'
import { confirmSheet } from './ConfirmSheet.tsx'
import { bwDeltaColor } from './shared/bw-delta.ts'
import { ui, update, updateGet } from './shared/store.ts'

// One weigh-in with its delete button, in the log sheet's recent three and in the full list.
// Tapping the date and time opens it to change its weight, time or day (#859).
// The full list asks first (`confirm`): it is months of history scrolled through on a phone, and a
// stray tap on one of its trash buttons took a past weigh-in with nothing to bring it back. The log
// sheet's three are the ones just typed, where taking back a typo in one tap is the point.
// Either way the toast offers Undo (#756): the weigh-in comes back as it was, and the store
// records it as added back (stampDeletions, or the reading stamped anew), so a device that synced
// the removal keeps it too. `dayShown` false leaves the date out (it heads the day's group).
interface WeighInRowProps {
  d: string
  r: WeighIn
  unit: WeightUnit
  confirm?: boolean
  dayShown?: boolean
}
export function WeighInRow({ d, r, unit, confirm = false, dayShown = true }: WeighInRowProps) {
  const time = readingTime(r)
  const delEntry = () => {
    const undo = updateGet((s) => removeWeighIn(s, d, r.id))
    if (!undo) return
    ui().toast('Weigh-in deleted', {
      action: 'Undo',
      onAction: () =>
        update((s) => {
          restoreWeighIn(s, undo)
        }),
    })
  }
  const when = [dayShown ? fmtDate(d, true) : '', time].filter(Boolean).join(' · ') || fmtDate(d, true)
  // For a screen reader the day is always said (P4): a day's second weigh-in shows only its time,
  // and "Delete weigh-in, 06:30" would be the name of one button per day.
  const whenSaid = [fmtDate(d, true), time].filter(Boolean).join(' · ')
  const ask = () =>
    confirmSheet({
      title: 'Delete weigh-in?',
      message: `${[fmtDate(d, true), time].filter(Boolean).join(' · ')} · ${fmtNum(r.w)} ${unit}`,
      confirmText: 'Delete',
      danger: true,
      onConfirm: delEntry,
    })
  return (
    <div className={'row between bw-row' + (dayShown ? '' : ' bw-sub')} data-reading={r.id}>
      <button
        type="button"
        className="bw-when-btn small muted"
        onClick={() => bwSheet({ edit: { d, id: r.id } })}
        aria-label={'Edit weigh-in' + ', ' + whenSaid}
      >
        {when}
      </button>
      <span className="row" style={{ gap: 12 }}>
        <b>
          {fmtNum(r.w)} {unit}
        </b>
        <button
          className="iconbtn"
          data-tour="weighin-del"
          style={{ width: 32, height: 30, borderRadius: 8, fontSize: 'var(--fs-subhead)', color: 'var(--red)' }}
          onClick={confirm ? ask : delEntry}
          aria-label={'Delete weigh-in' + ', ' + whenSaid}
        >
          <Icon name="trash" />
        </button>
      </span>
    </div>
  )
}

/* ============================ weigh-ins ============================ */
// Every weigh-in, week by week (Discord 'Weight'): each week under its mean and how far that
// moved from the week before, the numbers behind the curve on the card. The chart plots the
// weekly means, since the swing from one morning to the next is what makes a single weigh-in
// hard to read. The weeks start on the profile's first day of the week. A day with several
// weigh-ins (#859) lists them all with their times, under the day's value.
function WeighIns() {
  const st = useStore((s) => s.S)
  const ws = weekStartOf(st)
  const weeks = useMemo(() => weeklyWeights(st.bodyweight, ws), [st.bodyweight, ws])
  const points = useMemo(
    () =>
      [...weeks]
        .reverse()
        .map((w) => ({ t: new Date(w.key + 'T12:00:00').getTime(), y: Math.round(w.avg * 100) / 100, d: w.key })),
    [weeks],
  )
  const n = useMemo(() => allReadings(st.bodyweight).length, [st.bodyweight])
  const mode = dailyModeOf(st)
  if (!n)
    return (
      <>
        <h3>Weigh-ins</h3>
        <div className="empty">
          <div className="ico">
            <Icon name="scale" />
          </div>
          No weigh-ins yet. Log your weight to start the curve.
        </div>
      </>
    )
  return (
    <>
      <h3 style={{ marginBottom: 2 }}>Weigh-ins</h3>
      <div className="muted small" style={{ marginBottom: 10 }}>
        {n === 1 ? `${n} weigh-in` : `${n} weigh-ins`}
      </div>
      <div className="chart">
        <LineChart points={points} h={140} unit={st.unit} goal={st.targetW} />
      </div>
      <div className="small dim" style={{ marginTop: 6 }}>
        Weekly average
      </div>
      {weeks.map((w) => {
        // Only a change the display can show: at one decimal, 0.02 kg is "0", and an arrow over a
        // zero says something moved when, as far as the screen goes, nothing did.
        const moved = w.delta != null && fmtNum(Math.abs(w.delta)) !== fmtNum(0)
        return (
          <div key={w.key} data-week={w.key}>
            <div className="row between" style={{ margin: '16px 2px 4px', gap: 8 }}>
              <span className="small" style={{ fontWeight: 600 }}>
                {`Week of ${fmtDate(w.key)}`}
              </span>
              <span className="small row" style={{ gap: 8 }}>
                {moved && (
                  <span className="row" style={{ gap: 2, fontWeight: 500, color: bwDeltaColor(w.delta, w.avg) }}>
                    <Icon
                      name={(w.delta ?? 0) > 0 ? 'arrowUp' : 'arrowDown'}
                      style={{ fontSize: 'var(--fs-caption)' }}
                    />
                    {fmtNum(Math.abs(w.delta ?? 0))}
                  </span>
                )}
                <span className="muted" style={{ whiteSpace: 'nowrap' }}>
                  {`Average ${fmtNum(w.avg) + ' ' + st.unit}`}
                </span>
              </span>
            </div>
            <div className="list" style={{ gap: 0 }}>
              {w.entries.map((b) => {
                const rs = readingsOf(b)
                if (rs.length <= 1)
                  return rs.map((r) => <WeighInRow key={b.d + '|' + r.id} d={b.d} r={r} unit={st.unit} confirm />)
                return (
                  <div key={b.d} data-day={b.d}>
                    <div className="row between bw-day">
                      <span className="small muted">{fmtDate(b.d, true)}</span>
                      <span className="small dim">{dailyLabel(mode, fmtNum(b.w) + ' ' + st.unit)}</span>
                    </div>
                    {rs.map((r) => (
                      <WeighInRow key={b.d + '|' + r.id} d={b.d} r={r} unit={st.unit} confirm dayShown={false} />
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </>
  )
}
// The line over a day with several weigh-ins: which one the day's value is.
const dailyLabel = (mode: string, w: string) =>
  mode === 'avg' ? `Day average ${w}` : mode === 'last' ? `Last value ${w}` : `Morning value ${w}`
export const weighInsSheet = () => ui().openSheet(() => <WeighIns />)
