// The weekly weight rate's words (migration-plan.md, D5a), for WeightRate.tsx (React),
// WeightRate.solid.tsx and its sheet. The trend and the corridor are lib/bodyweight.ts.
import { weightRate, rateCorridor, rateStatus, type WeightRate as Rate } from '../lib/bodyweight.ts'
import type { AppState, RateGoal } from '../lib/domain-types.ts'

// Two decimals, signed: a lean bulk is +0.2 kg a week, and one decimal would round half of it away.
const signed = (v: number) =>
  new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(
    Math.round(v * 100) / 100 + 0,
  )
const size = (v: number) => new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 }).format(v)

const STATUS = {
  in: { text: () => 'On pace', color: 'var(--acc-ink)' },
  slow: { text: () => 'Slower than planned', color: 'var(--gold-ink)' },
  fast: {
    text: (dir: RateGoal['dir']) => (dir === 'gain' ? 'Gaining faster than planned' : 'Losing faster than planned'),
    color: 'var(--gold-ink)',
  },
  off: { text: () => 'Outside your range', color: 'var(--gold-ink)' },
}

export const rateText = (rate: Extract<Rate, { enough: true }>, unit = 'kg') =>
  `Trend ${signed(rate.perWeek) + ' ' + unit} a week (${signed(rate.pct) + ' %'})`

/** The card's line for a worked-out rate; null without a corridor and without enough weigh-ins. */
export function rateLine(
  rate: Rate,
  goal: AppState['rateGoal'],
  unit: string | undefined,
): { text: string; status: { text: string; color: string } | null } | null {
  const corridor = rateCorridor(goal)
  if (!rate.enough && !corridor) return null
  const status = rateStatus(rate, goal)
  return {
    text: rate.enough
      ? rateText(rate, unit)
      : 'A few more weigh-ins, spread over the next days, and you get a weekly trend.',
    status: status && corridor ? { text: STATUS[status].text(corridor.dir), color: STATUS[status].color } : null,
  }
}

/** What the sheet says the range typed so far means. */
export function rangeText(dir: RateGoal['dir'], lo: number, hi: number, unit: string | undefined) {
  if (dir === 'hold') return `Hold within ±${size(hi) + ' ' + unit} a week.`
  const span = `${size(Math.min(lo, hi))} to ${size(Math.max(lo, hi)) + ' ' + unit} a week.`
  return (dir === 'lose' ? 'Lose ' : 'Gain ') + span
}

export { weightRate }
