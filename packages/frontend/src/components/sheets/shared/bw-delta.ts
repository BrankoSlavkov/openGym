import { S } from './store.ts'

/* ============================ target weight ============================ */
// The color of a weight change: toward the target weight is good, away from it is not. Without a
// target there is no direction, so it stays neutral. (Was in GoalSheet.tsx; plain, so React rows
// and the Solid goal sheet share it.)
export function bwDeltaColor(delta: number | null | undefined, currentW: number): string {
  if (!delta) return 'var(--label-2)'
  const target = S().targetW
  if (!target) return 'var(--label)'
  const up = target > currentW
  return delta > 0 === up ? 'var(--acc-ink)' : 'var(--red-ink)'
}
