import { componentStyles } from './Heatmap.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './Heatmap.styles.ts'
import { useEffect, useRef, useState } from 'react'
import { fmtVol, isoOf, todayISO, MONTHS, weekStartOf, weekDayOffset } from '../lib/format.ts'
import { workoutDay, workoutDuration, sessionVolume } from '../lib/history.ts'
import { tappable } from '../lib/use-sheet-keyboard.ts'
import { Segmented } from './ui.tsx'
import { dayNoteOf, dayNoteLine } from '../lib/day-notes.ts'
import type { AppState } from '../lib/domain-types.ts'
import { DEF } from '../store/useStore.ts'

type Metric = 'vol' | 'time'
const normalizeMetric = (value: unknown): Metric => (value === 'vol' ? 'vol' : 'time')
type DayCounts = { n: number; vol: number; min: number }

// GitHub-style activity heatmap, shaded by the selected time or volume metric per day.
// With `counts` ({ 'YYYY-MM-DD': n }) it draws those instead, with no Time/Volume switch: the
// progress-photo gallery's chart of the days that have photos (#949). `legend` is then the
// [fewer, more] words at the ends of the scale and `countLabel(n)` a day's tooltip.
export default function Heatmap({ S, onDay, metric: selectedMetric, onMetricChange, counts, legend, countLabel }: {
  S: AppState
  onDay?: (iso: string) => void
  metric?: Metric
  onMetricChange?: (metric: Metric) => void
  counts?: Readonly<Record<string, number>>
  legend?: readonly [string, string]
  countLabel?: (count: number) => string
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [localMetric, setLocalMetric] = useState(() => normalizeMetric(selectedMetric ?? S?.heatmapMetric))
  useEffect(() => {
    if (wrapRef.current) wrapRef.current.scrollLeft = wrapRef.current.scrollWidth
  }, [])

  const metric = normalizeMetric(selectedMetric ?? localMetric)
  const metricValue = counts ? 'n' : metric === 'vol' ? 'vol' : 'min'
  const changeMetric = (value: Metric) => {
    const next = normalizeMetric(value)
    if (selectedMetric == null) setLocalMetric(next)
    onMetricChange?.(next)
  }

  const agg: Record<string, DayCounts> = {}
  if (counts) {
    for (const [day, n] of Object.entries(counts)) if (n > 0) agg[day] = { n, vol: 0, min: 0 }
  } else
    (S.workouts || []).forEach((w) => {
      const day = workoutDay(w)
      if (!day) return
      const a = (agg[day] = agg[day] || { n: 0, vol: 0, min: 0 })
      a.n++
      // Recounted from the sets (sessionVolume), so units, per-side and the warm-up switch apply.
      a.vol += sessionVolume(w, S)
      a.min += Math.max(0, Math.round(workoutDuration(w) / 60000))
    })
  const values = Object.values(agg)
    .map((a) => a[metricValue])
    .filter((v) => v > 0)
    .sort((a, b) => a - b)
  const q = (p: number) => values[Math.min(values.length - 1, Math.floor(p * values.length))] ?? 0
  const t1 = q(0.25),
    t2 = q(0.5),
    t3 = q(0.75)
  const level = (a?: DayCounts) =>
    !a ? 0 : !a[metricValue] ? 1 : a[metricValue] >= t3 ? 4 : a[metricValue] >= t2 ? 3 : a[metricValue] >= t1 ? 2 : 1

  const today = new Date()
  today.setHours(12, 0, 0, 0)
  const ws = weekStartOf(S)
  const end = new Date(today)
  end.setDate(today.getDate() - weekDayOffset(today.getDay(), ws))
  const start = new Date(end)
  start.setDate(end.getDate() - 52 * 7)

  const dayLabels: (string | null)[] = Array(7).fill(null)
  dayLabels[weekDayOffset(1, ws)] = 'Mon'
  dayLabels[weekDayOffset(3, ws)] = 'Wed'
  dayLabels[weekDayOffset(5, ws)] = 'Fri'

  const months = [],
    cols = []
  let lastMonth = -1
  for (let wk = 0; wk <= 52; wk++) {
    const colStart = new Date(start)
    colStart.setDate(start.getDate() + wk * 7)
    const mo = colStart.getMonth()
    const showM = mo !== lastMonth && colStart.getDate() <= 7 && wk < 51
    months.push(<span key={wk}>{showM ? MONTHS[mo] : ''}</span>)
    if (colStart.getDate() <= 7) lastMonth = mo
    const cells = []
    for (let d = 0; d < 7; d++) {
      const day = new Date(colStart)
      day.setDate(colStart.getDate() + d)
      const key = isoOf(day)
      const a = agg[key]
      // A day off with a note (#261): outlined, its note in the tooltip, and tappable like a
      // trained day so the note can be read (and changed) on a phone too.
      const note = !counts && !a && dayNoteOf(S, key)
      const cls =
        'hm-c l' +
        level(a) +
        (note ? ' noted' : '') +
        (key === todayISO() ? ' today' : '') +
        (day > today ? ' future' : '')
      cells.push(
        <div
          key={d}
          className={cls}
          title={
            key +
            (a && counts
              ? ` · ${countLabel ? countLabel(a.n) : a.n}`
              : a
                ? ` · ${a.n === 1 ? `${a.n} workout` : `${a.n} workouts`} · ${`${a.min} min`} · ${fmtVol(a.vol, S.unit ?? DEF.unit)}`
                : note
                  ? ` · ${dayNoteLine(note)}`
                  : '')
          }
          {...tappable(a || note ? () => onDay?.(key) : undefined)}
        />,
      )
    }
    cols.push(
      <div key={wk} className={'hm-col ' + stylex.props(styles.hmCol).className}>
        {cells}
      </div>,
    )
  }

  const [less, more] = counts
    ? legend || ['', '']
    : [metric === 'vol' ? 'Less volume' : 'Less time', metric === 'vol' ? 'More volume' : 'More time']
  return (
    <>
      {!counts && (
        <Segmented
          value={metric}
          onChange={changeMetric}
          options={[
            { value: 'time', label: 'Time' },
            { value: 'vol', label: 'Volume' },
          ]}
        />
      )}
      <div className="hm-wrap" ref={wrapRef}>
        <div
          className={'hm-months ' + stylex.props(componentStyles.hmMonths).className}
          style={{ marginInlineStart: 30 }}
        >
          {months}
        </div>
        <div className={'hm-body ' + stylex.props(styles.hmBody).className}>
          <div className={'hm-days ' + stylex.props(componentStyles.hmDays).className}>
            {dayLabels.map((lbl, i) => (
              <span key={i}>{lbl ? lbl : ''}</span>
            ))}
          </div>
          <div className={'hm-grid ' + stylex.props(styles.hmGrid).className}>{cols}</div>
        </div>
      </div>
      <div className="hm-legend">
        {less} <div className="hm-c l0" />
        <div className="hm-c l1" />
        <div className="hm-c l2" />
        <div className="hm-c l3" />
        <div className="hm-c l4" /> {more}
      </div>
    </>
  )
}
