// Stats → Overview → Daily form (v1.4.5, gm-insights): what your check-ins say about how the
// workouts went (lib/form-insights.js). Patterns only once there is enough to compare, with the
// counts on both sides and a plain word on how sure it is. Shown with the Health module on, once
// there is a check-in to show.
import * as stylex from '@stylexjs/stylex'
import { styles } from './DailyFormCard.styles.ts'
import { useMemo } from 'react'
import { fmtNum, todayISO } from '../lib/format.ts'

import { formDays, formScore, offerCheckin } from '../lib/daily-form.ts'
import { useStore } from '../store/useStore.ts'
import { Button } from './ui.tsx'
import { formInsights, insightProgress, workoutPerformance } from '../lib/form-insights.ts'
import { displayScale } from '../lib/effort.ts'
import CardHead from './CardHead.tsx'
import type { AppState } from '../lib/domain-types.ts'

// The good side of each factor, as the row's title.
const FACTOR_LABEL = {
  sleep: () => 'When you rate your sleep 4 or 5',
  energy: () => 'When your energy is 4 or 5',
  sore: () => 'When soreness is 1 or 2',
  stress: () => 'When stress is 1 or 2',
  form: () => 'On your good-form days',
}
const METRIC_LABEL = {
  strength: () => 'Estimated strength',
  volume: () => 'Volume',
  effort: () => 'Reps in reserve',
}
const SURE = {
  chance: () => 'Could easily be chance',
  maybe: () => 'Leaning that way',
  consistent: () => 'Pretty consistent so far',
}

const signed = (n: number, digits = 0) =>
  (n > 0 ? '+' : n < 0 ? '−' : '±') + fmtNum(Math.abs(Math.round(n * 10 ** digits) / 10 ** digits))

/** The words of one insight row: { title, value, sub }. */
function insightWords(x: ReturnType<typeof formInsights>[number], S: AppState) {
  const value = x.flat
    ? 'About the same'
    : x.metric === 'effort'
      ? displayScale(S) === 'rpe'
        ? `${signed(-x.diff, 1)} RPE`
        : `${signed(x.diff, 1)} RIR`
      : signed(x.diff) + ' %'
  const sub = [
    METRIC_LABEL[x.metric](),
    `${fmtNum(x.good.n)} vs ${fmtNum(x.other.n)} workouts`,
    SURE[x.confidence](),
  ].join(' · ')
  return { title: FACTOR_LABEL[x.factor](), value, sub }
}

// One computation per workout list (the store keeps the same array until a workout changes), so
// coming back to Stats does not walk the whole history again.
let perfCache: { key: unknown[]; perf: ReturnType<typeof workoutPerformance> } | null = null
export function cachedPerformance(S: AppState) {
  // Everything workoutPerformance reads: the 1RM formula and what counts towards volume too.
  const key = [S.workouts, S.unit, S.oneRmFormula, S.volumeWarmups, S.volumeBodyweight, S.bodyweight]
  if (perfCache && perfCache.key.every((k, i) => k === key[i])) return perfCache.perf
  const perf = workoutPerformance(S)
  perfCache = { key, perf }
  return perf
}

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
          sub="Four taps on sleep, energy, soreness and stress. On a rough day openGym offers to go lighter, and after a few weeks you see what your good days have in common."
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
  const title =
    score != null
      ? score >= 3.5
        ? 'Today looks like a good one'
        : score > 2.5
          ? 'Today is a middling sort of day'
          : 'Today is a take-it-easy day'
      : 'How your days and your workouts line up'
  const sub = recent.length
    ? recent.length === 1
      ? `${recent.length} check-in in the last two weeks`
      : `${recent.length} check-ins in the last two weeks`
    : null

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
      {!shown.length && flatOnes.length > 0 && (
        <div className="small muted dfc-note">
          So far your good and rough days end in about the same workouts. Nice and steady.
        </div>
      )}
      {progress && (
        <div className="small muted dfc-note">
          {`Insights show up once there is enough to compare: ${fmtNum(Math.min(progress.have, progress.need))} of ${fmtNum(progress.need)} workouts so far.`}
        </div>
      )}
      {insights.length > 0 && (
        <div className="small dim dfc-note">
          Patterns, not proof. Sleep is rarely the only thing that changed that day.
        </div>
      )}
    </div>
  )
}

function isoBack(iso: string, n: number) {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
