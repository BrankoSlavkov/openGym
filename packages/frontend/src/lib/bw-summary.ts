// Fork-only: the body-weight card's pure bits, shared by the React sheets and the Solid Home card
// (migration-plan.md, C1). Kept apart so GoalSheet.tsx and lib/bodyweight.ts stay close to upstream.
import { rollingAverage } from './bodyweight.ts'
import type { BodyweightDay } from './domain-types.ts'

/**
 * The colour of a weight change: grey for none, plain without a goal, the accent when it moves
 * toward the goal and red when it moves away (GoalSheet's bwDeltaColor reads the goal itself).
 */
export function bwDeltaTone(delta: number | null | undefined, currentW: number, target: number | null | undefined) {
  if (!delta) return 'var(--label-2)'
  if (!target) return 'var(--label)'
  const up = target > currentW
  return delta > 0 === up ? 'var(--acc-ink)' : 'var(--red-ink)'
}

/** The average line drawn over a body-weight chart, as on Home: one point per shown weigh-in day. */
export function bwAvgOverlay(bodyweight: readonly BodyweightDay[], points: readonly { d: string; t: number }[]) {
  const byDay = new Map(rollingAverage(bodyweight).map((a) => [a.d, a]))
  return {
    color: 'var(--bw-avg)',
    points: points.flatMap((p) => {
      const a = byDay.get(p.d)
      return a ? [{ t: p.t, y: a.avg }] : []
    }),
  }
}
