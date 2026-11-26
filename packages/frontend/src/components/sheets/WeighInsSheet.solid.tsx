/** @jsxImportSource @solidjs/web */
/* ============================ weigh-ins ============================ */
// Every weigh-in, week by week (Discord 'Weight'): each week under its mean and how far that
// moved from the week before, the numbers behind the curve on the card. The chart plots the
// weekly means, since the swing from one morning to the next is what makes a single weigh-in
// hard to read. The weeks start on the profile's first day of the week. A day with several
// weigh-ins (#859) lists them all with their times, under the day's value.
// migration-plan.md, B2; was WeighInsSheet.tsx. The chart is still React (LineChart, D5), in an island.
import { createMemo, For, Show } from 'solid-js'
import { weeklyWeights } from '../../lib/bodyweight.ts'
import { weekStartOf } from '../../lib/format.ts'
import { allReadings, dailyModeOf } from '../../lib/weigh-ins.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { useStore } from '../../store/useStore.ts'
import Icon from '../Icon.solid.tsx'
import { LineChart } from './shared/react-sheet-parts.ts'
import WeekGroup from './weigh-ins/WeekGroup.solid.tsx'

function WeighIns() {
  const bodyweight = useStore.select((s) => s.S.bodyweight)
  const ws = useStore.select((s) => weekStartOf(s.S))
  const unit = useStore.select((s) => s.S.unit)
  const targetW = useStore.select((s) => s.S.targetW)
  const mode = useStore.select((s) => dailyModeOf(s.S))
  const weeks = createMemo(() => weeklyWeights(bodyweight(), ws()))
  const points = createMemo(() =>
    [...weeks()]
      .reverse()
      .map((w) => ({ t: new Date(w.key + 'T12:00:00').getTime(), y: Math.round(w.avg * 100) / 100, d: w.key })),
  )
  const n = createMemo(() => allReadings(bodyweight()).length)
  return (
    <Show
      when={n()}
      fallback={
        <>
          <h3>Weigh-ins</h3>
          <div class="empty">
            <div class="ico">
              <Icon name="scale" />
            </div>
            No weigh-ins yet. Log your weight to start the curve.
          </div>
        </>
      }
    >
      <h3 style={{ 'margin-bottom': '2px' }}>Weigh-ins</h3>
      <div class="muted small" style={{ 'margin-bottom': '10px' }}>
        {n() === 1 ? `${n()} weigh-in` : `${n()} weigh-ins`}
      </div>
      <div class="chart">
        <ReactIsland component={LineChart} props={{ points: points(), h: 140, unit: unit(), goal: targetW() }} />
      </div>
      <div class="small dim" style={{ 'margin-top': '6px' }}>
        Weekly average
      </div>
      <For each={weeks()}>{(w) => <WeekGroup w={w} unit={unit()} mode={mode()} />}</For>
    </Show>
  )
}

export const weighInsSheet = () => openSolidSheet(() => <WeighIns />)
