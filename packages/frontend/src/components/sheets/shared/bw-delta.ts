import { bwDeltaTone } from '../../../lib/bw-summary.ts'
import { S } from './store.ts'

/* ============================ target weight ============================ */
// The color of a weight change: toward the target weight is good, away from it is not. Without a
// target there is no direction, so it stays neutral (lib/bw-summary.ts). (Was in GoalSheet.tsx;
// plain, so React rows and the Solid goal sheet share it.)
export function bwDeltaColor(delta: number | null | undefined, currentW: number): string {
  return bwDeltaTone(delta, currentW, S().targetW)
}
