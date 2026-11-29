// The weekly cardio card and its goals (migration-plan.md, D5a): what the card shows, for
// CardioWeek.tsx (React) and CardioWeek.solid.tsx (Solid), and the edits its sheet makes. The sums
// and the goals themselves are lib/cardio-goals.ts.
import { fmtDate, fmtNum } from '../lib/format.ts'
import {
  KIND_ICON,
  KIND_LABEL,
  cardioGoalsOf,
  cardioWeekTotals,
  fromShown,
  goalValue,
  shownUnit,
  suggestedShown,
  toShown,
  unitsOf,
} from '../lib/cardio-goals.ts'
import type { GoalKind, GoalUnit, ShownUnit, ValidGoal } from '../lib/cardio-goals.ts'
import type { AppState } from '../lib/domain-types.ts'

/** "45 min", "3 sessions", "5 km", "1,000 m". */
export function amountText(v: number, u: ShownUnit) {
  if (u === 'min') return `${fmtNum(v)} min`
  if (u === 'n') return `${fmtNum(v)} sessions`
  return `${fmtNum(v)} ${u}`
}
/** "45 of 150 min", "2 of 3 sessions", "4.2 of 10 km". */
const progressText = (now: number, goal: number, u: ShownUnit) =>
  u === 'min' ? `${fmtNum(now)} of ${fmtNum(goal)} min` : `${fmtNum(now)} of ${amountText(goal, u)}`

/** Everything the card shows; null for someone who never logged cardio and set no goal. */
export function cardioWeekModel(S: AppState) {
  const goals = cardioGoalsOf(S)
  const weeks = cardioWeekTotals(S)
  // Nothing to show for someone who never logged cardio: the card only takes room once it means something.
  if (!weeks.some((w) => (w.by.any?.min || 0) > 0 || (w.by.any?.n || 0) > 0) && !goals.length) return null
  const main: ValidGoal = goals[0] || { kind: 'any', unit: 'min', v: 0 }
  const mu = shownUnit(main, S)
  const series = weeks.map((w) => toShown(goalValue(w, main), mu))
  const goal = main.v ? toShown(main.v, mu) : 0
  const now = series[series.length - 1] ?? 0
  const top = Math.max(goal, ...series, 1)
  const cur = weeks[weeks.length - 1]
  return {
    kind: main.kind === 'any' ? null : { icon: KIND_ICON[main.kind], label: KIND_LABEL[main.kind] },
    line: goal ? progressText(now, goal, mu) : amountText(now, mu),
    reached: goal > 0 && now >= goal,
    button: goals.length === 1 ? amountText(goal, mu) : goals.length ? 'Goals' : 'Goal',
    goal: goal > 0 ? { max: goal, now: Math.min(now, goal), p: Math.min(1, now / goal), g: goal / top } : null,
    rows: goals.slice(1).map((g) => {
      const u = shownUnit(g, S)
      const v = toShown(goalValue(cur, g), u),
        gv = toShown(g.v, u)
      return {
        key: g.kind + '-' + g.unit,
        icon: KIND_ICON[g.kind],
        name: KIND_LABEL[g.kind],
        text: progressText(v, gv, u),
        met: v >= gv,
        max: gv,
        now: Math.min(v, gv),
        p: Math.min(1, v / gv),
      }
    }),
    barsLabel: weeks.map((w, i) => fmtDate(w.week, true) + ': ' + amountText(series[i] ?? 0, mu)).join(', '),
    bars: weeks.map((w, i) => ({
      key: w.week,
      cls: 'cardio-bar' + (i === weeks.length - 1 ? ' now' : '') + (goal && (series[i] ?? 0) >= goal ? ' met' : ''),
      h: (series[i] ?? 0) / top,
    })),
    from: weeks[0] ? fmtDate(weeks[0].week, true) : '',
  }
}

export const UNIT_LABEL: Record<GoalUnit, string> = { min: 'Minutes', km: 'Distance', n: 'Sessions' }

/** The goal being edited: its place in the list (-1: a new one) and the values typed so far. */
export interface GoalEdit {
  at: number
  kind: GoalKind
  unit: GoalUnit
  val: number
}

/** A saved goal, opened to change it. */
export function editGoal(S: AppState, g: ValidGoal, at: number): GoalEdit {
  return { at, kind: g.kind, unit: g.unit, val: toShown(g.v, shownUnit(g, S)) }
}

/** A new goal: 150 minutes of anything first, a run after that. */
export function freshGoal(goals: ValidGoal[]): GoalEdit {
  const kind: GoalKind = goals.some((g) => g.kind === 'any' && g.unit === 'min') ? 'run' : 'any'
  return { at: -1, kind, unit: 'min', val: suggestedShown(kind, 'min') }
}

/** Another activity or unit: the number it already has, else the one it starts at. */
export function pickGoal(S: AppState, goals: ValidGoal[], edit: GoalEdit, kind: GoalKind, unit: GoalUnit): GoalEdit {
  const un = unitsOf(kind).includes(unit) ? unit : 'min'
  const had = goals.find((g) => g.kind === kind && g.unit === un)
  const su = shownUnit({ kind, unit: un, v: 0 }, S)
  return { ...edit, kind, unit: un, val: had ? toShown(had.v, su) : suggestedShown(kind, su) }
}

/** The list with the edited goal saved. One goal per activity and unit: saving over another one replaces it. */
export function withEditedGoal(S: AppState, goals: ValidGoal[], { at, kind, unit, val }: GoalEdit): ValidGoal[] {
  const u = shownUnit({ kind, unit, v: 0 }, S)
  const goal: ValidGoal = { kind, unit, v: unit === 'km' ? fromShown(val, u) : Math.round(val) }
  const list = goals
    .map((g, i) => (i === at ? goal : g))
    .filter((g, i) => i === at || g.kind !== kind || g.unit !== unit)
  if (at < 0) list.push(goal)
  return list
}

/** The list with one goal moved first: the card's big number. */
export function goalFirst(goals: ValidGoal[], at: number): ValidGoal[] {
  const g = goals[at]
  return g ? [g, ...goals.filter((_, i) => i !== at)] : goals
}
