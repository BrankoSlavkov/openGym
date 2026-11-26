// "What the Coach sees": the writes and the one rule the React and Solid screens share
// (CoachSees.tsx, CoachSees.solid.tsx, coach-sees/OptionalRows.solid.tsx). The categories are
// api/coach/core/categories.ts; each person's choices are S.coach.share and S.coach.web.
import { OPTIONAL_CATEGORIES } from '../../../api/coach/core/categories.ts'
import { emptyCoach } from '../lib/coach.ts'
import { useStore } from '../store/useStore.ts'
import type { GetConfig200 } from '../generated/models/index.ts'

export type OptionalCategory = (typeof OPTIONAL_CATEGORIES)[number]['id']
const OPTIONAL_IDS = OPTIONAL_CATEGORIES.map((c) => c.id)

/** Whether web research can be offered here, and if not, why not (null when it can). */
export function webBlocker(config: GetConfig200 | null | undefined) {
  return config?.coach?.web ? null : 'Your server’s admin hasn’t switched this on.'
}

/** Switches one optional category on or off for every request from now on. */
export const setShare = (id: OptionalCategory, on: boolean) =>
  useStore.getState().update((s) => {
    s.coach = s.coach || emptyCoach()
    s.coach.share = { ...(s.coach.share || {}), [id]: on }
  })

/** Lets the Coach search the web, or not. */
export const setWeb = (on: boolean) =>
  useStore.getState().update((s) => {
    s.coach = s.coach || emptyCoach()
    s.coach.web = !!on
  })

/** Two shareOf() answers alike: a Solid read of it updates only when a choice changes. */
export const sameShare = (a: Record<string, boolean>, b: Record<string, boolean>) =>
  OPTIONAL_IDS.every((id) => a[id] === b[id])
