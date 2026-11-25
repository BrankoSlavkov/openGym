import { styles } from '../Stats.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { useState } from 'react'
import { matchExercise } from '../../lib/exercises.ts'
import LineChart from '../../components/LineChart.tsx'
import { ChartLegend } from '../../components/StatBars.tsx'
import { Segmented, SelectRow } from '../../components/ui.tsx'
import { SET_COLORS, rangeOptions } from './shared.ts'
import { useExerciseProgress } from './use-exercise-progress.ts'
import ExerciseNotes from './ExerciseNotes.tsx'
import ExerciseDays from './ExerciseDays.tsx'
import type { ProfileState } from '../../store/useStore.ts'

// Exercise progress: one exercise charted over a range, its best and its last sessions.
export default function ExerciseProgressCard({ S, effortOn }: { S: ProfileState; effortOn: boolean }) {
  const [exId, setExId] = useState<string | null>(null)
  const [exMetric, setExMetric] = useState('top')
  // What the Body weight view measures the lift by: 'e1rm' (default) or the heaviest set.
  const [relBasis, setRelBasis] = useState('e1rm')
  // Exercise progress over a date range (issue #511), All by default. Only the chart follows it:
  // "Best:" and the recent sessions under it stay all-time.
  const [exRange, setExRange] = useState(0)
  const x = useExerciseProgress(S, { exId, exMetric, relBasis, exRange, effortOn })
  const {
    kind,
    hd,
    exHist,
    curEx,
    exOptionLabel,
    matcherOf,
    XS,
    exUnit,
    effPts,
    maxChartPts,
    perSet,
    perSetChart,
    relChartPts,
    onRel,
    onSets,
    onEff,
    onMax,
    chartPts,
    rangeTooShort,
    exOpts,
    exMetricValue,
    exLegend,
  } = x
  const pickMetric = (v: string) => {
    if (v.startsWith('bw-')) {
      setRelBasis(v.slice(3))
      setExMetric('bodyweight')
    } else setExMetric(v)
  }

  return (
    <>
      <div className="card" data-tour="stats-records">
        <h2>Exercise progress</h2>
        {exHist.length ? (
          <>
            {/* What to chart, as one grouped list: the exercise, then the chart of it. */}
            <div className="sect-b ex-pick">
              <SelectRow
                title="Exercise"
                sheetTitle="Exercise progress"
                value={curEx}
                onChange={setExId}
                stackedValue
                options={exHist.map((id) => ({
                  value: id,
                  label: exOptionLabel(id),
                }))}
                search={{
                  placeholder: 'Search…',
                  label: 'Search…',
                  emptyLabel: 'No match',
                  match: (option, query) => matchExercise(matcherOf(option.value ?? ''), query),
                }}
              />
              {exOpts.length > 1 && (
                <SelectRow title="Chart" value={exMetricValue} onChange={pickMetric} options={exOpts} />
              )}
            </div>
            <Segmented
              className="seg-range"
              of="Exercise progress"
              value={exRange}
              onChange={setExRange}
              options={rangeOptions()}
            />
            <div className="chart">
              {rangeTooShort ? (
                <div className="empty small">Fewer than two workouts in this period. Pick a longer one.</div>
              ) : onSets ? (
                <LineChart
                  points={perSetChart?.anchors}
                  series={perSetChart?.series}
                  h={150}
                  unit={perSet?.metric === 'reps' ? 'reps' : XS.unit}
                />
              ) : onRel ? (
                <LineChart points={relChartPts} h={150} unit="% BW" />
              ) : onMax ? (
                <LineChart points={maxChartPts} h={150} unit="reps" />
              ) : onEff ? (
                <LineChart
                  points={effPts}
                  h={150}
                  unit={hd}
                  color="var(--gold-ink)"
                  invert={kind === 'rir'}
                  yHint={{ hi: 'Harder' }}
                  tickPrefix={hd + ' '}
                />
              ) : (
                <LineChart points={chartPts} h={150} unit={exUnit} />
              )}
            </div>
            {exLegend && (
              <ChartLegend
                className={'ex-legend ' + stylex.props(styles.exLegend).className}
                items={(perSetChart?.ns ?? []).map((n) => ({
                  key: String(n),
                  mark: 'dot',
                  color: SET_COLORS[n - 1] ?? 'var(--label-2)',
                  label: `Set ${n}`,
                }))}
              />
            )}
            <ExerciseNotes x={x} />
            <ExerciseDays x={x} effortOn={effortOn} />
          </>
        ) : (
          <div className="muted small">Finish your first workout and your progress curves will show up here.</div>
        )}
      </div>
    </>
  )
}
