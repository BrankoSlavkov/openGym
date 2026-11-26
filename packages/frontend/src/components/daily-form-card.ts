// The words and numbers of Stats → Overview → Daily form (lib/form-insights.js), shared by the React
// card (DailyFormCard.tsx) and the Solid one (DailyFormCard.solid.tsx) while both exist
// (migration-plan.md, C1). Framework-free.
import { fmtNum } from '../lib/format.ts'
import { formInsights, workoutPerformance } from '../lib/form-insights.ts'
import { displayScale } from '../lib/effort.ts'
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

export type FormInsight = ReturnType<typeof formInsights>[number]

/** The words of one insight row: { title, value, sub }. */
export function insightWords(x: FormInsight, S: AppState) {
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

/** The card's title: how today looks from today's check-in, or what the card is about. */
export function formTitle(score: number | null) {
  return score != null
    ? score >= 3.5
      ? 'Today looks like a good one'
      : score > 2.5
        ? 'Today is a middling sort of day'
        : 'Today is a take-it-easy day'
    : 'How your days and your workouts line up'
}

/** The card's subtitle: the check-ins of the last two weeks, or nothing. */
export function recentSub(n: number) {
  return n ? (n === 1 ? `${n} check-in in the last two weeks` : `${n} check-ins in the last two weeks`) : null
}

/** The day `n` days before `iso`. */
export function isoBack(iso: string, n: number) {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const OFFER_SUB =
  'Four taps on sleep, energy, soreness and stress. On a rough day openGym offers to go lighter, and after a few weeks you see what your good days have in common.'
export const FLAT_NOTE = 'So far your good and rough days end in about the same workouts. Nice and steady.'
export const PROOF_NOTE = 'Patterns, not proof. Sleep is rarely the only thing that changed that day.'
export const progressNote = (have: number, need: number) =>
  `Insights show up once there is enough to compare: ${fmtNum(Math.min(have, need))} of ${fmtNum(need)} workouts so far.`
