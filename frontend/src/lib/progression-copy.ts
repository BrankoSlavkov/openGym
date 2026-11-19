import { POLICY_NAME } from './progression.ts'
import type { Prescription } from './domain-types.ts'

/** What the workout screen says about a target's progression (progressionGuidance). */
export interface ProgressionGuidance {
  policyLabel: string
  why: NonNullable<Prescription['why']>
  prog?: Prescription['prog'] | null
}

/**
 * Presentation-only view of a progression result. The engine remains the source of truth for
 * both the outcome and its explanation; this helper only makes the policy behind that result
 * explicit in the workout guidance.
 */
/** A progression `why` as words: a template with its {0}, {1}… filled in, or a plain string. */
export function whyText(why: unknown): string {
  if (!Array.isArray(why)) return why == null ? '' : String(why)
  const [template, ...args] = why
  return String(template ?? '').replace(/\{(\d+)\}/g, (m, i: string) => (args[+i] === undefined ? m : String(args[+i])))
}

export function progressionGuidance(plan: Prescription | null | undefined): ProgressionGuidance | null {
  // A running programme's target (lib/programmes.js) explains itself, whatever the policy.
  if (plan?.kind === 'programme' && plan.why)
    return { policyLabel: 'Programme', why: plan.why, prog: plan.prog || null }
  // A deload week of your own (lib/deload-cycle.js) says so, whatever the policy.
  if (plan?.kind === 'deloadweek' && plan.why)
    return { policyLabel: 'Deload week', why: plan.why, prog: plan.prog || null }
  if (!plan?.why || plan.kind === 'off' || plan.policy === 'off' || !plan.policy) return null
  const policyLabel = POLICY_NAME[plan.policy]
  if (!policyLabel) return null
  return { policyLabel, why: plan.why }
}
