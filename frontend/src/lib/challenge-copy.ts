// The words of the monthly challenges (lib/challenges.js), for the Home card and Stats
// alike. Kept apart from the engine.
import { fmtNum } from './format.ts'
import { LB_KG } from './units.ts'
import type { ChallengePick, WeightUnit } from './domain-types.ts'

// A volume target shown in the profile's unit: tonnes for kg, pounds for lb. A target picked in
// the other unit (the profile switched since) is converted for the screen.
const volIn = (n: number, from: WeightUnit, unit: WeightUnit) =>
  from === unit ? n : unit === 'lb' ? n / LB_KG : n * LB_KG
const tonnes = (kg: number) => fmtNum(Math.round(kg / 100) / 10) + ' t'
const pounds = (lb: number) => (lb >= 10000 ? fmtNum(Math.round(lb / 100) / 10) + 'k' : fmtNum(Math.round(lb))) + ' lb'
const volText = (n: number, from: WeightUnit | null | undefined, unit: WeightUnit) =>
  unit === 'lb' ? pounds(volIn(n, from || 'kg', 'lb')) : tonnes(volIn(n, from || 'kg', 'kg'))

/** The challenge as a goal: "14 workouts this month". `unit` is the profile's. */
export function challengeTitle(p: ChallengePick, unit: WeightUnit = 'kg') {
  const n = p.n
  switch (p.id) {
    case 'workouts':
      return n === 1 ? `${n} workout this month` : `${n} workouts this month`
    case 'weeks':
      return 'Train every week this month'
    case 'volume':
      return `Lift ${volText(n, p.u, unit)} this month`
    case 'prs':
      return n === 1 ? `Hit ${n} new PR` : `Hit ${n} new PRs`
    case 'pullups':
      return n === 1 ? `${n} pull-up this month` : `${n} pull-ups this month`
    case 'pushups':
      return n === 1 ? `${n} push-up this month` : `${n} push-ups this month`
    case 'cardio':
      return n === 1 ? `${n} minute of cardio` : `${n} minutes of cardio`
    case 'newex':
      return n === 1 ? `Try ${n} exercise you have never done` : `Try ${n} exercises you have never done`
    case 'muscles':
      return 'Every muscle group at least once'
    case 'weighins':
      return n === 1 ? `Log your weight on ${n} day` : `Log your weight on ${n} days`
    default:
      return 'Challenges'
  }
}

/** How far: "7 / 14", or "32.4 / 50 t" for volume. */
export function challengeCount(p: ChallengePick & { have: number }, unit: WeightUnit = 'kg') {
  if (p.id === 'volume') {
    const have = unit === 'lb' ? (p.u === 'lb' ? p.have : p.have / LB_KG) : p.u === 'lb' ? p.have * LB_KG : p.have
    const goal = volIn(p.n, p.u || 'kg', unit)
    const num =
      unit === 'lb'
        ? goal >= 10000
          ? fmtNum(Math.floor(have / 100) / 10) + 'k'
          : fmtNum(Math.floor(have))
        : fmtNum(Math.floor(have / 100) / 10)
    return `${num} / ${volText(p.n, p.u, unit)}`
  }
  return `${fmtNum(Math.min(Math.floor(p.have), 99999))} / ${fmtNum(p.n)}`
}

/** "November 2026" in the app's language. */
export function monthLabel(key: string, { short = false } = {}) {
  const [y = NaN, m = NaN] = key.split('-').map(Number)
  try {
    return new Date(y, m - 1, 15).toLocaleDateString(
      'en-GB',
      short ? { month: 'short', year: 'numeric' } : { month: 'long', year: 'numeric' },
    )
  } catch {
    return key
  }
}

/** "2 of 3 done". */
export const doneLine = (done: number, total: number) => `${done} of ${total} done`
