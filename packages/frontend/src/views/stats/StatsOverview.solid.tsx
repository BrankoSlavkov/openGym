/** @jsxImportSource @solidjs/web */
// The Overview part of Stats: the headline numbers, the streak, the year of activity and the last
// workouts. In Solid (migration-plan.md, D5b); the streak and challenge cards are still React.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { workoutDay } from '../../lib/history.ts'
import { isOn } from '../../lib/modules.ts'
import { nav } from '../../lib/nav.ts'
import { streakInfo } from '../../lib/streak.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import CardioWeekCard from '../../components/CardioWeek.solid.tsx'
import DailyFormCard from '../../components/DailyFormCard.solid.tsx'
import Heatmap from '../../components/Heatmap.solid.tsx'
import WorkoutRow from '../../components/sheets/WorkoutRow.solid.tsx'
import { calendarSheet, dayOverrideSheet, workoutDetailSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { Button } from '../../components/ui.solid.ts'
import type { ProfileState } from '../../store/useStore.ts'
import { ChallengesStatsCard, StreakCard } from './react-stats-parts.ts'
import { RECENT_ROWS } from './shared.ts'
import { STATS_FIELDS } from './stats-fields.ts'
import StatsTiles from './StatsTiles.solid.tsx'

const openStreakHelp = () => calendarSheet(undefined, { help: true })

export default function StatsOverview(props: { S: ProfileState; motivationOn: boolean }) {
  const view = (fields: readonly (keyof ProfileState)[]) => createProfileView(() => props.S, fields, { daily: true })
  const streakS = view(STATS_FIELDS.streak)
  const challengesS = view(STATS_FIELDS.challenges)
  const cardioS = view(STATS_FIELDS.cardio)
  const heatmapS = view(STATS_FIELDS.heatmap)
  const trained = createMemo(() => props.S.workouts.length > 0)
  // The streak with its best run, freezes and badges (lib/streak.ts).
  const streak = createMemo(() => streakInfo(streakS()))
  const workouts = createMemo(() => props.S.workouts)
  const recent = createMemo(() => workouts().slice(-RECENT_ROWS).reverse())
  // A memo, so the heatmap's grid follows the setting and not every edit of the profile.
  const metric = createMemo(() => (props.S.heatmapMetric === 'vol' ? 'vol' : 'time'))
  const openDay = (iso: string) => {
    const ws = workouts().filter((w) => workoutDay(w) === iso)
    const only = ws[0]
    if (ws.length === 1 && only) workoutDetailSheet(only)
    else if (ws.length) calendarSheet(iso)
    else dayOverrideSheet(iso)
  }

  return (
    <section class="stats-sect" id="stats-overview" data-stats-sect="overview" aria-label="Overview">
      <StatsTiles S={props.S} />
      <Show when={trained() && props.motivationOn}>
        <ReactIsland component={StreakCard} props={{ info: streak(), onHelp: openStreakHelp }} />
        {/* The month's challenges and the trophy shelf (lib/challenges.ts), folded to one line. */}
        <ReactIsland component={ChallengesStatsCard} props={{ S: challengesS() }} />
      </Show>
      {/* Daily form (v1.4.5): what the check-ins say. */}
      <Show when={isOn(props.S, 'health')}>
        <DailyFormCard S={props.S} />
      </Show>
      {/* Cardio minutes a week, with a goal if you set one (D#84). */}
      <Show when={trained()}>
        <CardioWeekCard S={cardioS()} />
      </Show>

      <div class="card">
        <h2>Activity (last 12 months)</h2>
        <Heatmap
          S={heatmapS()}
          metric={metric()}
          onMetricChange={(metric) =>
            useStore.getState().update((s) => {
              s.heatmapMetric = metric
            })
          }
          onDay={openDay}
        />
      </div>

      <Show when={trained()}>
        <div class="row between stats-list-h">
          <h4 class="sec" style={{ margin: '0' }}>
            Recent workouts
          </h4>
          <Button size="sm" variant="ghost" trailingIcon="chevronRight" onClick={() => nav('/history')}>
            All {workouts().length}
          </Button>
        </div>
        <div class="list">
          <For each={recent()} keyed={(w) => w.id}>
            {(w) => <WorkoutRow w={w()} onClick={() => workoutDetailSheet(w())} />}
          </For>
        </div>
      </Show>
    </section>
  )
}
