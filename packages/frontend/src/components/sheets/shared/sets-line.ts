import { fmtNum } from '../../../lib/format.ts'
import { fmtSec } from '../../../lib/history.ts'
import { bandText } from '../../../lib/bands.ts'
import type { SetRow } from '../../../lib/domain-types.ts'

// "60 kg × 5, 5, 4", or "60×5 · 62.5×5" when the weight changed between sets; a bodyweight lift
// without load is just its reps. A set taken to failure keeps its "F", as it does in the history,
// and a band set its colours, "12 × Red".
/** A done set as the finish summary lines read it. */
export type LineSet = Pick<SetRow, 'w' | 'r' | 'sec' | 'side' | 'bands'> & { f?: boolean }
export function setsLine(sets: readonly LineSet[], unit: string): string {
  const ws = new Set(sets.map((s) => s.w))
  const reps = (s: LineSet) => s.r + (s.bands?.length ? ' × ' + bandText(s.bands) : '') + (s.f ? ' ' + 'F' : '')
  if (ws.size === 1) {
    const w0 = sets[0]?.w ?? 0
    return (w0 > 0 ? fmtNum(w0) + ' ' + unit + ' × ' : '') + sets.map(reps).join(', ')
  }
  return sets.map((s) => (s.w != null && s.w > 0 ? fmtNum(s.w) + '×' : '') + reps(s)).join(' · ')
}
// The holds of a session the same way: "0:45, 0:45, 0:45", "10 kg × 1:00, 1:00" with weight added,
// and a per-side hold side by side, "L 0:30, 0:30  ·  R 0:30, 0:25".
export function holdsLine(sets: readonly LineSet[], unit: string): string {
  const time = (s: LineSet) => fmtSec(s.sec) + (s.f ? ' ' + 'F' : '')
  const one = (list: readonly LineSet[]) => {
    const w0 = list[0]?.w ?? 0
    if (new Set(list.map((s) => s.w)).size === 1)
      return (w0 > 0 ? fmtNum(w0) + ' ' + unit + ' × ' : '') + list.map(time).join(', ')
    return list.map((s) => (s.w != null && s.w > 0 ? fmtNum(s.w) + '×' : '') + time(s)).join(' · ')
  }
  const all: [string, LineSet[]][] = [
    ['', sets.filter((s) => !s.side)],
    ['L', sets.filter((s) => s.side === 'L')],
    ['R', sets.filter((s) => s.side === 'R')],
  ]
  const groups = all.filter((g) => g[1].length)
  return groups.map(([k, list]) => (k ? k + ' ' : '') + one(list)).join('  ·  ')
}
