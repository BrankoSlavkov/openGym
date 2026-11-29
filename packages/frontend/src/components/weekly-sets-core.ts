// The weekly-sets Home line's words, for WeeklySets.tsx (React) and WeeklySets.solid.tsx (Solid)
// (migration-plan.md, D5a).
import type { AppState } from '../lib/domain-types.ts'
import { fmtNum, todayISO } from '../lib/format.ts'
import { mostRoom, weeklyMuscleSets } from '../lib/muscle-targets.ts'

/** The muscle with the most room this week in words, or null before the week's first set. */
export function weeklySetsLine(S: AppState): string | null {
  const rows = weeklyMuscleSets(S, todayISO())
  if (!rows.some((r) => r.sets > 0)) return null
  const room = mostRoom(rows)
  return room
    ? `Most room this week: ${room.name}, ${fmtNum(room.sets)} of ${room.lo}–${room.hi} sets`
    : 'Every main muscle is in range this week. Tidy.'
}
