// Stats → Overview → Daily form (v1.4.5, gm-insights): what your check-ins say about how the
// workouts went (lib/form-insights.js). Patterns only once there is enough to compare, with the
// counts on both sides and a plain word on how sure it is. Shown with the Health module on, once
// there is a check-in to show.
import * as stylex from '@stylexjs/stylex'
import { styles } from './DailyFormCard.styles.ts'
import { useMemo } from 'react'
import { todayISO } from '../lib/format.ts'

import { formDays, formScore, offerCheckin } from '../lib/daily-form.ts'
import { useStore } from '../store/useStore.ts'
import { Button } from './ui.tsx'
import { formInsights, insightProgress } from '../lib/form-insights.ts'
import CardHead from './CardHead.tsx'
import type { AppState } from '../lib/domain-types.ts'
import {
  cachedPerformance,
  FLAT_NOTE,
  formTitle,
  insightWords,
  isoBack,
  OFFER_SUB,
  progressNote,
  PROOF_NOTE,
  recentSub,
} from './daily-form-card.ts'

export { cachedPerformance } from './daily-form-card.ts'

export default function DailyFormCard({ S }: { S: AppState }) {
  const today = todayISO()
  const days = formDays(S)
  const offer = offerCheckin(S)
  // The comparison reads every workout (about 120 ms over 2,000 of them), so only for the card that
  // shows it: not for the one-time offer, not when the card is not there at all.
  const needPerf = days.length > 0 || S.dailyForm === true
  const perf = useMemo(
    () => (needPerf ? cachedPerformance(S) : []),
    [needPerf, S.workouts, S.unit, S.oneRmFormula, S.volumeWarmups, S.volumeBodyweight, S.bodyweight],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  const insights = useMemo(() => (needPerf ? formInsights(S, { perf }) : []), [needPerf, perf, S.dayForm]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!days.length && S.dailyForm !== true && !offer) return null
  // Asked once, here and never on Start: switched on, the check-in opens before the next workout.
  const setOn = (v: boolean) =>
    useStore.getState().update((s) => {
      s.dailyForm = v
    })
  if (offer && !days.length)
    return (
      <div className="card dform-card" data-daily-form="offer">
        <CardHead
          icon="moon"
          tint="var(--indigo)"
          eyebrow="Daily form"
          title="Check in before workouts?"
          sub={OFFER_SUB}
        />
        <div className="card-head-indent row" style={{ gap: 8, marginTop: 10 }}>
          <Button size="sm" variant="tinted" icon="check" onClick={() => setOn(true)}>
            Turn it on
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setOn(false)}>
            Not for me
          </Button>
        </div>
      </div>
    )

  const recent = days.filter((d) => d.d > isoBack(today, 14))
  const todays = days.find((d) => d.d === today)
  const score = todays ? formScore(todays) : null
  const title = formTitle(score)
  const sub = recentSub(recent.length)

  const shown = insights.filter((x) => !x.flat).slice(0, 3)
  const flatOnes = insights.filter((x) => x.flat)
  const progress = !insights.length ? insightProgress(S, { perf }) : null
  return (
    <div className="card dform-card" data-daily-form>
      <CardHead icon="moon" tint="var(--indigo)" eyebrow="Daily form" title={title} sub={sub} />
      {shown.length > 0 && (
        <div className={'dfc-ins ' + stylex.props(styles.dfcIns).className} data-insights>
          {shown.map((x) => {
            const w = insightWords(x, S)
            return (
              <div className="dfc-in" key={x.factor + x.metric}>
                <div className={'dfc-in-m ' + stylex.props(styles.dfcInM).className}>
                  <span className={'dfc-in-t ' + stylex.props(styles.dfcInT).className}>{w.title}</span>
                  <span className={'dfc-in-s ' + stylex.props(styles.dfcInS).className}>{w.sub}</span>
                </div>
                <span className={'dfc-in-v' + (x.diff > 0 ? ' up' : ' down')}>{w.value}</span>
              </div>
            )
          })}
        </div>
      )}
      {!shown.length && flatOnes.length > 0 && <div className="small muted dfc-note">{FLAT_NOTE}</div>}
      {progress && <div className="small muted dfc-note">{progressNote(progress.have, progress.need)}</div>}
      {insights.length > 0 && <div className="small dim dfc-note">{PROOF_NOTE}</div>}
    </div>
  )
}
