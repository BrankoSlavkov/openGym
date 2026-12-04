/** @jsxImportSource @solidjs/web */
/* Muscles (stats redesign): one card where there were three lists of sets per muscle ("Muscle
   balance", "Sets per muscle this week", "Weekly muscle volume"). The map on top, then one bar per
   main muscle against its target range (lib/muscle-targets.ts): Completed counts the sets you did
   (a week, or the weekly average of a longer window), Planned the sets your plan programs in a
   week. This week's plan rides along on the Completed bars as a tick, so the old "11/11 · 100%"
   is still there to read. Fatigue and Strength stay one tap away in the same card. In Solid
   (migration-plan.md, D5b): each view works out its own figures, so only the open one walks the
   history; what was picked is kept here, across the views. */
import { createSignal, Match, Switch } from 'solid-js'
import { createProfileView } from '../../solid/create-profile-view.ts'
import { Segmented } from '../../components/ui.solid.ts'
import type { ProfileState } from '../../store/useStore.ts'
import { createNow } from './create-now.ts'
import { createMusclePicks } from './create-muscle-picks.solid.ts'
import { STATS_FIELDS } from './stats-fields.ts'
import MusclesSets from './MusclesSets.solid.tsx'
import MusclesFatigue from './MusclesFatigue.solid.tsx'
import MusclesStrength from './MusclesStrength.solid.tsx'

const VIEWS = [
  { value: 'sets', label: 'Sets' },
  { value: 'fatigue', label: 'Fatigue' },
  { value: 'strength', label: 'Strength' },
]

export default function MusclesCard(props: { S: ProfileState; planFocus?: boolean }) {
  const [view, setView] = createSignal('sets')
  const picks = createMusclePicks(() => props.planFocus ?? false)
  const recovery = createProfileView(() => props.S, STATS_FIELDS.recovery)
  const now = createNow(recovery)

  return (
    <div class="card muscles-card" id="weekly-volume" data-tour="stats-body" data-muscles="true">
      <h2>Muscles</h2>
      <Segmented
        class="seg-range"
        of="Muscles"
        value={view()}
        onChange={(v) => {
          setView(v)
          picks.setMore(false)
        }}
        options={VIEWS}
      />
      <Switch>
        <Match when={view() === 'sets'}>
          <MusclesSets S={props.S} now={now()} picks={picks} />
        </Match>
        <Match when={view() === 'fatigue'}>
          <MusclesFatigue S={recovery()} body={props.S.body} now={now()} picks={picks} />
        </Match>
        <Match when={view() === 'strength'}>
          <MusclesStrength S={props.S} now={now()} picks={picks} />
        </Match>
      </Switch>
    </div>
  )
}
