import { styles } from './Stats.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { useEffect, useState } from 'react'
import { useNavigate } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { countedS } from '../lib/counted-log.ts'
import { entryTimes } from '../lib/exercise-time.ts'
import Icon from '../components/Icon.tsx'
import { reportSheet } from '../components/ReportSheet.tsx'
import { StrengthLevelsCard } from '../components/StrengthLevel.tsx'
import { loadOfWeeklyPlan } from '../lib/muscles.ts'
import { hasEffort, hasEstimableEffort } from '../lib/effort.ts'
import { isOn } from '../lib/modules.ts'
import { StatsIndex } from './stats/StatsIndex.tsx'
import { ExerciseTimeCard } from './stats/ExerciseTimeCard.tsx'
import StatsOverview from './stats/StatsOverview.tsx'
import StatsLinks from './stats/StatsLinks.tsx'
import ExerciseProgressCard from './stats/ExerciseProgressCard.tsx'
import MusclesCard from './stats/MusclesCard.tsx'
import EffortCard from './stats/EffortCard.tsx'
import type { ModuleId } from '../lib/modules.ts'

// The cards live in ./stats/, one per file; these names are still read from here.
export { FATIGUE_LEVELS, STRENGTH_LEVELS, weeksSinceTraining } from './stats/muscles.ts'
export { ExerciseTimeCard, StatsIndex }
export type { StatsSection } from './stats/StatsIndex.tsx'

export default function Stats() {
  const nav = useNavigate()
  // Exercises kept out of progression are kept out of the statistics too (lib/counted-log.js).
  const S = countedS(useStore((s) => s.S))
  // Plan's "Weekly muscle volume" row lands here (/stats?focus=weekly-volume): the Muscles card
  // opens on Planned and scrolls into view. The router is a HashRouter, so the query sits in the
  // hash; the scroll waits a frame for the page's own scroll-to-top on navigation to happen first.
  const [planFocus] = useState(() =>
    /[?&]focus=weekly-volume\b/.test(typeof window === 'undefined' ? '' : window.location.hash || ''),
  )
  useEffect(() => {
    if (!planFocus) return
    const frame = window.requestAnimationFrame(() =>
      document.getElementById('weekly-volume')?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }),
    )
    return () => window.cancelAnimationFrame(frame)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Settings → Modules (lib/modules.js): a module switched off takes its parts of Stats with it.
  const on = (id: ModuleId) => isOn(S, id)
  const effortOn = on('effort'),
    bodyOn = on('body'),
    motivationOn = on('motivation')
  const workouts = S.workouts

  const effortCard = effortOn && (hasEffort(S) || hasEstimableEffort(S))
  const timeCard = workouts.some((w) => entryTimes(w).length)
  // With Effort off the time per exercise moves to the end of Lifts, so no part is a lone card.
  const hasEffortSect = effortCard || (effortOn && timeCard)
  const sections = [
    { value: 'overview', label: 'Overview' },
    ...(bodyOn ? [{ value: 'body', label: 'Body' }] : []),
    { value: 'lifts', label: 'Lifts' },
    ...(hasEffortSect ? [{ value: 'effort', label: 'Effort' }] : []),
  ]

  return (
    <>
      <div className="hdr">
        <div>
          <h1>Stats</h1>
          <div className="sub">{'Progress & history'}</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="iconbtn" onClick={reportSheet} aria-label="Performance report" title="Performance report">
            <Icon name="note" />
          </button>
          <button className="iconbtn" data-tour="stats-history" onClick={() => nav('/history')} aria-label="History">
            <Icon name="history" />
          </button>
        </div>
      </div>

      {/* The page in four parts (redesign 1.4.5, P5), each with its own heading, and a sticky index
        that jumps to them and follows the scroll. It is still one page: every card is where a
        scroll finds it. /stats?section=lifts (and body, effort) opens on that part. */}
      <StatsIndex sections={sections} />

      <StatsOverview S={S} bodyOn={bodyOn} motivationOn={motivationOn} />

      {bodyOn && (
        <section className="stats-sect" id="stats-body" data-stats-sect="body" aria-labelledby="stats-h-body">
          <h2 className={'stats-sect-h ' + stylex.props(styles.statsSectH).className} id="stats-h-body">
            Body
          </h2>
          <StatsLinks S={S} bodyOn={bodyOn} motivationOn={motivationOn} />
        </section>
      )}

      <section className="stats-sect" id="stats-lifts" data-stats-sect="lifts" aria-labelledby="stats-h-lifts">
        <h2 className={'stats-sect-h ' + stylex.props(styles.statsSectH).className} id="stats-h-lifts">
          Lifts
        </h2>
        <ExerciseProgressCard S={S} effortOn={effortOn} />
        {(workouts.length > 0 || Object.keys(loadOfWeeklyPlan(S)).length > 0) && (
          <MusclesCard S={S} planFocus={planFocus} />
        )}
        {/* Beginner to Elite for the main lifts (lib/strength-level.js); hidden without a weigh-in. */}
        {workouts.length > 0 && on('strength') && <StrengthLevelsCard S={S} />}
        {!effortOn && timeCard && <ExerciseTimeCard S={S} />}
        {!bodyOn && <StatsLinks S={S} bodyOn={bodyOn} motivationOn={motivationOn} />}
      </section>

      {hasEffortSect && (
        <section className="stats-sect" id="stats-effort" data-stats-sect="effort" aria-labelledby="stats-h-effort">
          <h2 className={'stats-sect-h ' + stylex.props(styles.statsSectH).className} id="stats-h-effort">
            Effort
          </h2>
          {effortCard && <EffortCard S={S} />}
          {timeCard && <ExerciseTimeCard S={S} />}
        </section>
      )}
    </>
  )
}
