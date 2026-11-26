// The intake questionnaire's answers and rules without a framework (migration-plan.md, C6; was the
// top of CoachIntake.tsx): the choices, the equipment list, the weekday rules and the line that
// says who runs the Coach.
import { EXDB } from '../../lib/exercises.ts'
import { defaultTrainingDays } from '../../lib/coach.ts'
import type { CoachProfile } from '../../lib/domain-types.ts'
import type { GetConfig200 } from '../../generated/models/index.ts'

/** A choice on the goal or experience screen: its value, its [title, detail] and its icon. */
export type ChoiceDef = readonly [value: string, text: () => [string, string], icon: string]
/** The answers while the questionnaire runs: every field present. */
export type Answers = Required<CoachProfile>
/** What the disclosure endpoint says (an older server also said who pays). */
export interface DisclosureInfo {
  provider?: string
  providerLabel?: string
  host?: string | null
  categories?: string[]
  payer?: string
}

// Each choice's text returns [title, detail], as CATEGORY_TEXT in lib/coach.ts does.
export const GOALS: readonly ChoiceDef[] = [
  ['strength', () => ['Get stronger', 'Heavier lifts, lower reps.'], 'barbell'],
  ['muscle', () => ['Build muscle', 'Volume and progression.'], 'arm'],
  ['general', () => ['General fitness', 'Balanced, sustainable training.'], 'heart'],
  ['fatloss', () => ['Lose fat', 'Keep strength while leaning out.'], 'flame'],
  ['endurance', () => ['Endurance', 'Higher reps, less rest, cardio.'], 'figureRun'],
]
export const EXPERIENCE: readonly ChoiceDef[] = [
  ['new', () => ['New to lifting', 'First months in the gym.'], 'sparkles'],
  ['returning', () => ['Coming back after a break', 'You know the movements; the numbers need rebuilding.'], 'reset'],
  ['regular', () => ['Training regularly', 'Consistent for a while now.'], 'trophy'],
]

// Equipment options come from the library's own taxonomy, most common first, so every choice
// on screen has exercises behind it.
export const EQUIPMENT = (() => {
  const count: Record<string, number> = {}
  EXDB.forEach((e) => {
    if (e.eq) count[e.eq] = (count[e.eq] || 0) + 1
  })
  return Object.keys(count)
    .sort((a, b) => (count[b] ?? 0) - (count[a] ?? 0))
    .slice(0, 14)
})()

export const QUICK_MIN = [30, 45, 60, 90]
export const OPTIONAL_STEPS = ['equipment', 'limits', 'extras']
export const QUESTIONS = ['goal', 'experience', 'days', 'length', 'equipment', 'limits', 'extras']
export const toHHMM = (min: number) => Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0')
const sameDays = (a: readonly number[], b: readonly number[]) => a.length === b.length && b.every((d) => a.includes(d))

/** Whether Continue can be pressed on the screen `key`. */
export const canContinue = (key: string, p: Answers) =>
  key === 'goal' ? !!p.goal : key === 'experience' ? !!p.experience : key === 'length' ? p.sessionMin >= 10 : true

// The weekdays start as the usual spread for the count and follow it until somebody picks their
// own. Mon/Wed/Fri left standing under a count of four saved a profile asking for four days
// that preferred three nobody had chosen (#620). Fewer picked days than the count stay a valid
// answer: the Coach fills the rest.
export const withDayCount = (p: Answers, n: number): Partial<Answers> => {
  const untouched = sameDays(p.preferredDays, defaultTrainingDays(p.daysPerWeek))
  return { daysPerWeek: n, preferredDays: untouched ? defaultTrainingDays(n) : p.preferredDays }
}
export const withDay = (p: Answers, d: number): Partial<Answers> => ({
  preferredDays: p.preferredDays.includes(d)
    ? p.preferredDays.filter((x) => x !== d)
    : [...p.preferredDays, d].sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)),
})
export const withEquipment = (p: Answers, e: string): Partial<Answers> => ({
  equipment: p.equipment.includes(e) ? p.equipment.filter((x) => x !== e) : [...p.equipment, e],
})

/** Who runs the Coach and who pays, as the consent screen says it. */
export const whoLine = (info: DisclosureInfo | null, config: GetConfig200 | null | undefined) =>
  info?.payer === 'you'
    ? `Sent straight to ${info.host || info.providerLabel} with your own API key. You pay for every request.`
    : `Sent to ${
        (info?.provider === 'compatible' && info.host) ||
        info?.providerLabel ||
        config?.coach?.providerLabel ||
        'the configured AI provider'
      }, running on this server under the instance owner’s account.`
