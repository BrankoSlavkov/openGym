/** @jsxImportSource @solidjs/web */
// Stats, in Solid (migration-plan.md, D5b): one page in four parts (redesign 1.4.5, P5), each with
// its own heading, and a sticky index that jumps to them and follows the scroll. Every card is
// where a scroll finds it. /stats?section=lifts (and body, effort) opens on that part. The cards
// are in ./stats/; each reads the profile through a view of its own fields (stats-fields.ts), so an
// edit elsewhere does not walk the history again.
import { createMemo, onSettled, Show, type Element as SolidElement } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { entryTimes } from '../lib/exercise-time.ts'
import { hasEffort, hasEstimableEffort } from '../lib/effort.ts'
import { isOn } from '../lib/modules.ts'
import { loadOfWeeklyPlan } from '../lib/muscles.ts'
import { nav } from '../lib/nav.ts'
import { createProfileView } from '../solid/create-profile-view.ts'
import { sx } from '../solid/sx.ts'
import Icon from '../components/Icon.solid.tsx'
import { StrengthLevelsCard } from '../components/StrengthLevel.solid.tsx'
import type { ScreenProps } from '../shell/solid-views.ts'
import { styles } from './Stats.styles.ts'
import { createCountedProfile } from './stats/create-counted-profile.ts'
import { reportSheet } from '../components/sheets/solid-sheets-lazy.ts'
import { STATS_FIELDS } from './stats/stats-fields.ts'
import EffortCard from './stats/EffortCard.solid.tsx'
import ExerciseProgressCard from './stats/ExerciseProgressCard.solid.tsx'
import ExerciseTimeCard from './stats/ExerciseTimeCard.solid.tsx'
import MusclesCard from './stats/MusclesCard.solid.tsx'
import StatsIndex from './stats/StatsIndex.solid.tsx'
import StatsLinks from './stats/StatsLinks.solid.tsx'
import StatsOverview from './stats/StatsOverview.solid.tsx'

/** A part of the page under its heading. */
function Part(props: { id: string; title: string; children: SolidElement }) {
  return (
    <section
      class="stats-sect"
      id={'stats-' + props.id}
      data-stats-sect={props.id}
      aria-labelledby={'stats-h-' + props.id}
    >
      <h2 {...sx('stats-sect-h', styles.statsSectH)} id={'stats-h-' + props.id}>
        {props.title}
      </h2>
      {props.children}
    </section>
  )
}

export default function Stats(_props: Partial<ScreenProps>) {
  // Exercises kept out of progression are kept out of the statistics too (lib/counted-log.ts).
  const S = createCountedProfile(useStore.select((s) => s.S))
  // Plan's "Weekly muscle volume" row lands here (/stats?focus=weekly-volume): the Muscles card
  // opens on Planned and scrolls into view. The query sits in the hash; the scroll waits a frame for
  // the page's own scroll-to-top on navigation to happen first.
  const planFocus = /[?&]focus=weekly-volume\b/.test(window.location.hash || '')
  onSettled(() => {
    if (!planFocus) return
    const frame = window.requestAnimationFrame(() =>
      document.getElementById('weekly-volume')?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }),
    )
    return () => window.cancelAnimationFrame(frame)
  })
  // Settings → Modules (lib/modules.ts): a module switched off takes its parts of Stats with it.
  const effortOn = createMemo(() => isOn(S(), 'effort'))
  const bodyOn = createMemo(() => isOn(S(), 'body'))
  const motivationOn = createMemo(() => isOn(S(), 'motivation'))
  const strengthOn = createMemo(() => isOn(S(), 'strength'))

  const log = createProfileView(S, STATS_FIELDS.hasEffort)
  const planS = createProfileView(S, STATS_FIELDS.plan, { daily: true })
  const levelsS = createProfileView(S, STATS_FIELDS.levels)
  const trained = createMemo(() => S().workouts.length > 0)
  const hasPlan = createMemo(() => Object.keys(loadOfWeeklyPlan(planS())).length > 0)
  const effortCard = createMemo(() => effortOn() && (hasEffort(log()) || hasEstimableEffort(log())))
  const timeCard = createMemo(() => log().workouts.some((w) => entryTimes(w).length))
  // With Effort off the time per exercise moves to the end of Lifts, so no part is a lone card.
  const effortPart = createMemo(() => effortCard() || (effortOn() && timeCard()))
  const sections = createMemo(() => [
    { value: 'overview', label: 'Overview' },
    ...(bodyOn() ? [{ value: 'body', label: 'Body' }] : []),
    { value: 'lifts', label: 'Lifts' },
    ...(effortPart() ? [{ value: 'effort', label: 'Effort' }] : []),
  ])
  const links = () => <StatsLinks S={S()} bodyOn={bodyOn()} motivationOn={motivationOn()} />

  return (
    <>
      <div class="hdr">
        <div>
          <h1>Stats</h1>
          <div class="sub">Progress &amp; history</div>
        </div>
        <div class="row" style={{ gap: '8px' }}>
          <button
            class="iconbtn"
            onClick={() => reportSheet()}
            aria-label="Performance report"
            title="Performance report"
          >
            <Icon name="note" />
          </button>
          <button class="iconbtn" data-tour="stats-history" onClick={() => nav('/history')} aria-label="History">
            <Icon name="history" />
          </button>
        </div>
      </div>

      <StatsIndex sections={sections()} />
      <StatsOverview S={S()} motivationOn={motivationOn()} />

      <Show when={bodyOn()}>
        <Part id="body" title="Body">
          {links()}
        </Part>
      </Show>

      <Part id="lifts" title="Lifts">
        <ExerciseProgressCard S={S()} effortOn={effortOn()} />
        <Show when={trained() || hasPlan()}>
          <MusclesCard S={S()} planFocus={planFocus} />
        </Show>
        {/* Beginner to Elite for the main lifts (lib/strength-level.ts); hidden without a weigh-in. */}
        <Show when={trained() && strengthOn()}>
          <StrengthLevelsCard S={levelsS()} />
        </Show>
        <Show when={!effortOn() && timeCard()}>
          <ExerciseTimeCard S={S()} />
        </Show>
        <Show when={!bodyOn()}>{links()}</Show>
      </Part>

      <Show when={effortPart()}>
        <Part id="effort" title="Effort">
          <Show when={effortCard()}>
            <EffortCard S={S()} />
          </Show>
          <Show when={timeCard()}>
            <ExerciseTimeCard S={S()} />
          </Show>
        </Part>
      </Show>
    </>
  )
}
