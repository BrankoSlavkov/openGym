// What the Coach's data-sharing question lists (CoachConsentSheet.solid.tsx asks it, and the React
// and Solid AiConsentSection take it back). The lines say what the payload actually carries
// (api/coach/core/payload.ts build): one per DATA_CATEGORIES entry, plus what you type, which rides
// along as the review note or the refine text. Short on purpose; the intake's consent screen has
// the long version.
import { DATA_CATEGORIES } from '../../../api/coach/core/categories.ts'
import { fmtDate, isoOf } from '../lib/format.ts'
import { withdrawAi, type aiConsents } from '../lib/coach-consent.ts'
import { emptyCoach } from '../lib/coach.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'

const LINES: Record<string, () => string> = {
  plan: () => 'Your plan: routines, exercises, sets, reps and schedule',
  training: () => 'Your workouts: weights, reps, times, effort and session notes',
  bodyweight: () => 'Your body weight and goal weight',
  profile: () => 'Your answers to the Coach: goal, days, equipment, limits and injuries',
  prefs: () => 'Your unit and language',
}

/** The lines of the question, in the payload's order. */
export const sharedLines = (): string[] => [
  ...DATA_CATEGORIES.map((k) => LINES[k]?.()).filter((l): l is string => !!l),
  'Anything you type to the Coach',
]

export type AiConsent = Awaited<ReturnType<typeof aiConsents>>[number]

/** A consent's row subtitle: by which way it goes, and since when. */
export const consentLine = (c: AiConsent) =>
  (c.via === 'server' ? 'Through your server' : 'With your API key') +
  ' · ' +
  `Allowed ${fmtDate(isoOf(new Date(c.at)), false, true)}`

/** Takes a consent back, and with the server's provider the automatic reviews too. */
export async function withdrawConsent(c: AiConsent) {
  await withdrawAi(c.key)
  // Automatic reviews run on the server with nobody there to ask, so a "no" to the server's
  // provider switches them off too; turning them back on asks again (CoachChat CadenceSheet).
  const { S, update } = useStore.getState()
  const cadence = S?.coach?.cadence
  if (c.via === 'server' && cadence && cadence !== 'off')
    update((s) => {
      ;(s.coach = s.coach || emptyCoach()).cadence = 'off'
    })
  useUI.getState().toast('Withdrawn. The Coach will ask before it sends anything again.')
}
