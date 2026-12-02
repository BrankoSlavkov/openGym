/** @jsxImportSource @solidjs/web */
// Home = what to do now + a quick glance; deep charts and history live in Stats. In Solid
// (migration-plan.md, C1; was Home.tsx). The cards still in React (the trainer's notice, the recap,
// the challenges, the streak rule) are drawn through islands.
import { createMemo, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { isOn } from '../lib/modules.ts'
import type { ModuleId } from '../lib/modules.ts'
import { nav } from '../lib/nav.ts'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import Button from '../components/Button.solid.tsx'
import CardHead from '../components/CardHead.solid.tsx'
import { StreakRuleWelcome } from '../components/StreakRuleWelcome.solid.tsx'
import { DeloadCard } from '../components/DeloadCard.solid.tsx'
import RecoveryHint from '../components/RecoveryHint.solid.tsx'
import WrappedHomeCard from '../components/WrappedHomeCard.solid.tsx'
import { ChallengesCard, RecapHomeCard } from '../shell/react-parts.ts'
import TrainerNotice from '../components/TrainerNotice.solid.tsx'
import { starterPlanSheet } from '../components/sheets/solid-sheets-lazy.ts'
import type { ScreenProps } from '../shell/solid-views.ts'
import HomeHeader from './home/HomeHeader.solid.tsx'
import PlanCard from './home/PlanCard.solid.tsx'
import WeightCard from './home/WeightCard.solid.tsx'
import StreakCard from './home/StreakCard.solid.tsx'

export default function Home(_props: Partial<ScreenProps>) {
  const S = useStore.select((s) => s.S)
  // Settings → Modules (lib/modules.js): what a module switched off hides here.
  const on = (id: ModuleId) => isOn(S(), id)
  const welcome = createMemo(() => !S().routines.length && !S().active)
  return (
    <div class="narrow">
      <HomeHeader />
      <TrainerNotice />
      <PlanCard />

      {/* Monday: Your week; the 1st: Your month (lib/recap.js). Off in Settings → Look & Home. */}
      <ReactIsland component={RecapHomeCard} props={{ S: S() }} />

      {/* December and January: the year in openGym is ready (lib/wrapped.js homeCardYear). */}
      <Show when={on('motivation')}>
        <WrappedHomeCard S={S()} />
      </Show>

      {/* What has rested and what is still recovering, kindly (lib/recovery-hint.js). */}
      <Show when={on('health')}>
        <RecoveryHint S={S()} />
      </Show>

      {/* A deload week now or next, or a lighter week suggested (lib/deload-cycle.js). */}
      <DeloadCard S={S()} />

      {/* This month's three challenges and how far you are (lib/challenges.js). */}
      <ReactIsland component={ChallengesCard} props={{ S: S() }} />

      <Show when={welcome()}>
        <div class="card">
          <CardHead
            icon="calendar"
            title="Welcome!"
            sub="Set up your weekly routine to get going, or grab a ready-made starter plan."
          />
          <Button variant="primary" icon="clipboard" onClick={() => starterPlanSheet()}>
            Load starter plan
          </Button>
          <div style={{ height: '8px' }} />
          <Button onClick={() => nav('/plan')}>Build my own plan</Button>
        </div>
      </Show>

      {/* A new profile picks how forgiving its streak is, once, right under the plan it starts with. */}
      <Show when={on('motivation') && S().streakRuleAsk === true && !S().streakRule}>
        <StreakRuleWelcome />
      </Show>

      <Show when={on('body') && S().showWeightCard !== false}>
        <WeightCard />
      </Show>

      <StreakCard />
    </div>
  )
}
