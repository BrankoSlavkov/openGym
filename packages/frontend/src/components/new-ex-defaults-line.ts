import type { AppState } from '../lib/domain-types.ts'
import { fmtSec, newExDefaultsOf } from '../lib/history.ts'

/** "3 × 10 · 3 × 0:45", as the Settings row shows it. */
export function newExLine(S: AppState): string {
  const { sets, reps, sec } = newExDefaultsOf(S)
  return `${sets} × ${reps} · ${sets} × ${fmtSec(sec)}`
}
