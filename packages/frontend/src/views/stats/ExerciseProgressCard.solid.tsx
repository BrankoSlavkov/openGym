/** @jsxImportSource @solidjs/web */
// Exercise progress: one exercise charted over a range, its best and its last sessions. In Solid
// (migration-plan.md, D5b); what it shows is create-exercise-progress.solid.ts.
import { createMemo, Show } from 'solid-js'
import { styles } from '../Stats.styles.ts'
import { sx } from '../../solid/sx.ts'
import { matchExercise } from '../../lib/exercises.ts'
import LineChart from '../../components/LineChart.solid.tsx'
import { ChartLegend } from '../../components/StatBars.solid.tsx'
import { Segmented, SelectRow } from '../../components/ui.solid.ts'
import type { ProfileState } from '../../store/useStore.ts'
import { SET_COLORS, RANGE_OPTIONS } from './shared.ts'
import { createExerciseProgress } from './create-exercise-progress.solid.ts'
import ExerciseNotes from './ExerciseNotes.solid.tsx'
import ExerciseDays from './ExerciseDays.solid.tsx'

export default function ExerciseProgressCard(props: { S: ProfileState; effortOn: boolean }) {
  const x = createExerciseProgress(
    () => props.S,
    () => props.effortOn,
  )
  const search = {
    placeholder: 'Search…',
    label: 'Search…',
    emptyLabel: 'No match',
    match: (option: { value: string | null }, query: string) =>
      matchExercise(x.list().matcherOf(option.value ?? ''), query),
  }
  const legend = createMemo(() => (x.metric() === 'sets' && !x.tooShort() ? (x.perSetChart()?.ns ?? []) : []))

  return (
    <div class="card" data-tour="stats-records">
      <h2>Exercise progress</h2>
      <Show
        when={x.list().ids.length > 0}
        fallback={<div class="muted small">Finish your first workout and your progress curves will show up here.</div>}
      >
        {/* What to chart, as one grouped list: the exercise, then the chart of it. */}
        <div class="sect-b ex-pick">
          <SelectRow
            title="Exercise"
            sheetTitle="Exercise progress"
            value={x.curEx()}
            onChange={x.setExId}
            stackedValue
            options={x.list().options}
            search={search}
          />
          <Show when={x.options().length > 1}>
            <SelectRow title="Chart" value={x.option()} onChange={x.pickMetric} options={x.options()} />
          </Show>
        </div>
        <Segmented
          class="seg-range"
          of="Exercise progress"
          value={x.range()}
          onChange={x.setRange}
          options={RANGE_OPTIONS}
        />
        <div class="chart">
          <Show
            when={!x.tooShort()}
            fallback={<div class="empty small">Fewer than two workouts in this period. Pick a longer one.</div>}
          >
            <LineChart
              points={x.chart().points}
              series={x.chart().series}
              h={150}
              unit={x.chart().unit}
              color={x.chart().color}
              invert={x.chart().invert}
              yHint={x.chart().yHint}
              tickPrefix={x.chart().tickPrefix}
            />
          </Show>
        </div>
        <Show when={legend().length > 0}>
          <ChartLegend
            class={sx('ex-legend', styles.exLegend).class}
            items={legend().map((n) => ({
              key: String(n),
              mark: 'dot',
              color: SET_COLORS[n - 1] ?? 'var(--label-2)',
              label: `Set ${n}`,
            }))}
          />
        </Show>
        <ExerciseNotes x={x} />
        <ExerciseDays x={x} effortOn={props.effortOn} />
      </Show>
    </div>
  )
}
