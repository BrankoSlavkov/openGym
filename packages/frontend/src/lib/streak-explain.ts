// Why each week counted the way it did, for the calendar (components/StreakCalendar.jsx). The
// streak's own walk decides (lib/streak.js streakInfo with its `log`); this only puts its verdict
// into words. Nothing here counts anything itself, so the calendar can never disagree with the
// number on Home.
import { streakInfo, FREEZE_EVERY, FREEZE_MAX } from './streak.ts'
import { todayISO, fmtDate } from './format.ts'
import { streakRuleOf } from './streak-rule.ts'
import type { StreakState, StreakInfo, WeekLog } from '../../../api/coach/core/streak.ts'
import type { StreakRuleId } from './domain-types.ts'

/** A rule's name and what it does, for the pickers and the how-to. */
export const ruleLabel = (r: StreakRuleId) =>
  ({ off: 'No freezes', gentle: 'Gentle', generous: 'Generous' })[r] || 'Generous'
export const ruleDesc = (r: StreakRuleId) =>
  ({
    off: 'Every week counts. Miss one and the streak starts over.',
    gentle: 'Bank 1 freeze, earned every 4 trained weeks. Two missed weeks in a row end the streak.',
    generous: 'Bank up to 2 freezes, one every 4 trained weeks. Even two missed weeks in a row can be covered.',
  })[r] || ''

/** "From now on: Gentle." with what it means for the weeks already counted. */
export const fromNowOn = (r: StreakRuleId) =>
  `From now on: ${ruleLabel(r)}.` + ' ' + 'Weeks already counted stay as they are.'

/**
 * For a week judged by a rule picked later on (S.streakRule.since, not a first pick), the line
 * that says so: "From the week of 2 Nov on: Gentle." Empty for every other week.
 */
export function ruleNote(S?: StreakState | null | undefined, wk?: string | null | undefined) {
  const r = streakRuleOf(S)
  if (!r || !r.since || !wk || wk < r.since) return ''
  return `From the week of ${fmtDate(r.since)} on: ${ruleLabel(r.rule)}.`
}

/** The streak as of `today` plus, per week key, what the walk decided (see streakInfo's `log`). */
export function streakWeeks(S?: StreakState | null | undefined, today = todayISO()) {
  const log = new Map<string, WeekLog>()
  const info = streakInfo(S, today, log)
  return { info, log }
}

/** A week's mark in the calendar: 'on' | 'excused' | 'frozen' | 'broke' | 'missed' | 'open', or null (none). */

/** The sentence a tapped week gets. `entry` is the log's record for that week. */
export function explainWeek(entry?: Pick<WeekLog, 's'> & Partial<WeekLog> | null) {
  if (!entry) return ''
  switch (entry.s) {
    case 'on': {
      const base = `You trained, so this week counts. Streak: ${entry.run}.`
      return entry.earned ? base + ' ' + 'It also earned a freeze.' : base
    }
    case 'excused':
      if (entry.tag === 'sick')
        return 'You were sick, so this week is excused. The streak kept going and no freeze was spent.'
      if (entry.tag === 'injured')
        return 'You were injured, so this week is excused. The streak kept going and no freeze was spent.'
      return 'You were travelling, so this week is excused. The streak kept going and no freeze was spent.'
    case 'frozen':
      return 'No workout, so a freeze covered it. The streak kept going, but this week adds nothing to the count.'
    case 'broke':
      return entry.rule === 'off'
        ? 'No workout, and your rule has no freezes, so the streak started over.'
        : 'No workout and no freeze left, so the streak started over.'
    case 'missed':
      return 'No workout this week.'
    case 'open':
      return 'Still open. One workout and it counts.'
    default:
      return ''
  }
}

/** The line beside the freeze chips: how the next freeze is earned, or that the bank is full. */
export function freezeLine(info: Pick<StreakInfo, 'freezes' | 'toNextFreeze'> & { max?: number }) {
  const max = info.max ?? FREEZE_MAX
  if (!max) return 'No freezes on your rule. Every week counts.'
  if (info.freezes >= max) return 'Freezes full. A missed week uses one, no harm done.'
  return (info.toNextFreeze || FREEZE_EVERY) === 1
    ? 'One more week with a workout earns a freeze.'
    : `${info.toNextFreeze || FREEZE_EVERY} more weeks with a workout earn a freeze.`
}

/**
 * The line for a planned day that went by without a workout (the calendar's hollow dot). Only
 * the week decides the streak, so this says what that week made of it: `weekEntry` is the log's
 * record for the day's week, or null with the streak off.
 */
export function explainMissedDay(weekEntry?: Pick<WeekLog, 's'> | null | undefined) {
  const s = weekEntry?.s
  if (s === 'on') return 'Planned, not trained. No harm done: you trained another day that week, so it still counts.'
  if (s === 'open') return 'Planned, not trained. Any other day this week still counts.'
  return 'Planned, not trained. Any workout that week would have counted.'
}

/** The sick and travel weeks a year, as the Settings row shows it. */
export const excuseLabel = (n: number) => (n > 0 ? (n === 1 ? `${n} week a year` : `${n} weeks a year`) : 'Off')

/** The line under the sick and travel picker: how many are left this year. */
export function excuseLine(info?: Partial<Pick<StreakInfo, 'excuseCap' | 'excuseLeft'>> | null) {
  const cap = info?.excuseCap ?? 0
  if (!info || !cap) return 'Sick and travel notes leave the streak to the freezes.'
  return (info.excuseLeft ?? cap) === 1 ? 'One left this year.' : `${info.excuseLeft ?? cap} left this year.`
}
