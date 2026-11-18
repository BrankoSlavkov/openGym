// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
import { POLICY_NAME } from './progression.ts'

/**
 * Presentation-only view of a progression result. The engine remains the source of truth for
 * both the outcome and its explanation; this helper only makes the policy behind that result
 * explicit in the workout guidance.
 */
/** A progression `why` as words: a template with its {0}, {1}… filled in, or a plain string. */
export function whyText(why) {
  if (!Array.isArray(why)) return why == null ? '' : String(why)
  const [template, ...args] = why
  return String(template ?? '').replace(/\{(\d+)\}/g, (m, i) => (args[+i] === undefined ? m : String(args[+i])))
}

export function progressionGuidance(plan) {
  // A running programme's target (lib/programmes.js) explains itself, whatever the policy.
  if (plan?.kind === 'programme' && plan.why)
    return { policyLabel: 'Programme', why: plan.why, prog: plan.prog || null }
  // A deload week of your own (lib/deload-cycle.js) says so, whatever the policy.
  if (plan?.kind === 'deloadweek' && plan.why)
    return { policyLabel: 'Deload week', why: plan.why, prog: plan.prog || null }
  if (!plan?.why || plan.kind === 'off' || plan.policy === 'off') return null
  const policyLabel = POLICY_NAME[plan.policy]
  if (!policyLabel) return null
  return { policyLabel, why: plan.why }
}
