import { componentStyles } from './Heatmap.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './Heatmap.styles.ts'
import { useEffect, useRef, useState } from 'react'
import { tappable } from '../lib/use-sheet-keyboard.ts'
import { Segmented } from './ui.tsx'
import type { AppState } from '../lib/domain-types.ts'
import { heatmapModel, normalizeMetric, METRIC_OPTIONS, type Metric } from './heatmap-core.ts'

// GitHub-style activity heatmap; the counting, shading and grid are heatmap-core.ts, shared with
// Heatmap.solid.tsx (migration-plan.md, D5a).
export default function Heatmap({
  S,
  onDay,
  metric: selectedMetric,
  onMetricChange,
  counts,
  legend,
  countLabel,
}: {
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
  const changeMetric = (value: Metric) => {
    const next = normalizeMetric(value)
    if (selectedMetric == null) setLocalMetric(next)
    onMetricChange?.(next)
  }
  const m = heatmapModel({ S, metric, counts, legend, countLabel })

  return (
    <>
      {!counts && <Segmented value={metric} onChange={changeMetric} options={METRIC_OPTIONS} />}
      <div className="hm-wrap" ref={wrapRef}>
        <div
          className={'hm-months ' + stylex.props(componentStyles.hmMonths).className}
          style={{ marginInlineStart: 30 }}
        >
          {m.months.map((txt, wk) => (
            <span key={wk}>{txt}</span>
          ))}
        </div>
        <div className={'hm-body ' + stylex.props(styles.hmBody).className}>
          <div className={'hm-days ' + stylex.props(componentStyles.hmDays).className}>
            {m.dayLabels.map((lbl, i) => (
              <span key={i}>{lbl}</span>
            ))}
          </div>
          <div className={'hm-grid ' + stylex.props(styles.hmGrid).className}>
            {m.cols.map((col) => (
              <div key={col.key} className={'hm-col ' + stylex.props(styles.hmCol).className}>
                {col.cells.map((c) => (
                  <div
                    key={c.key}
                    className={c.cls}
                    title={c.title}
                    {...tappable(c.tap ? () => onDay?.(c.key) : undefined)}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="hm-legend">
        {m.less} <div className="hm-c l0" />
        <div className="hm-c l1" />
        <div className="hm-c l2" />
        <div className="hm-c l3" />
        <div className="hm-c l4" /> {m.more}
      </div>
    </>
  )
}
