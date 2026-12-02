// When the Coach looks by itself (S.coach.cadence), read and changed (CadenceSheet.solid.tsx).
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { emptyCoach } from '../../lib/coach.ts'
import { isDeclined } from '../../lib/coach-errors.ts'
import { requestErrorText } from '../../lib/request-error.ts'
import { sameSession } from '../../data/index.solid.ts'
import type { CoachNamespace } from '../../lib/domain-types.ts'
import { ensureAiConsent } from '../../components/coach/coach-requests.ts'

export type CadenceMode = 'off' | 'weekly' | 'every'

/** The cadence when it is on. */
export const cadenceOf = (coach: CoachNamespace | null | undefined) =>
  coach?.cadence && coach.cadence !== 'off' ? coach.cadence : null

export const cadenceLabel = (coach: CoachNamespace | null | undefined) => {
  const c = cadenceOf(coach)
  if (!c) return 'Off'
  return c.weekly ? 'Weekly' : 'After every few workouts'
}

const patch = (fn: (c: CoachNamespace) => void) =>
  useStore.getState().update((s) => {
    fn((s.coach = s.coach || emptyCoach()))
  })

// Automatic reviews send your training while nobody is looking, so switching them on is where
// the data-sharing question is asked for them. "Not now" leaves them off.
export async function setCadenceMode(m: CadenceMode) {
  if (m !== 'off') {
    const mine = sameSession()
    try {
      await ensureAiConsent()
    } catch (e) {
      if (mine() && !isDeclined(e)) useUI.getState().toast(requestErrorText(e, {}, 'Could not ask the Coach'))
      return
    }
  }
  patch((c) => {
    c.cadence = m === 'off' ? 'off' : m === 'weekly' ? { weekly: { day: 0, time: '18:00' } } : { everyWorkouts: 4 }
  })
}

export const setWeekly = (change: { day?: number; time?: string }) =>
  patch((c) => {
    c.cadence = { weekly: { ...cadenceOf(c)?.weekly, ...change } }
  })

export const setEveryWorkouts = (n: number) =>
  patch((c) => {
    c.cadence = { everyWorkouts: n }
  })
