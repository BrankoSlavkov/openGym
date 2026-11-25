import type { AppState, ActiveEntry } from './domain-types.ts'
import { isWarmupRow } from './workout-model.ts'
import { modeOf, liveReramp, barFloor } from './history.ts'
import { exView } from './ex-unit.ts'
import { dropGrid } from './plates.ts'
import { isAssisted } from './exercises.ts'

// The open warm-ups follow the first work set when its weight changes mid-workout (#156,
// lib/history.js liveReramp): 100 → 110 and the rungs not done yet move with it, on this gym's
// plates. A rung you typed yourself or already did stays. `e` is the entry in its own unit.
export function rerampOpen(s: AppState, e: ActiveEntry, i: number) {
  if (!e?.sets || isWarmupRow(e.sets[i]) || e.sets.findIndex((x) => !isWarmupRow(x)) !== i) return
  const cfg = { ...(e.target || {}), id: e.id ?? '' }
  if (modeOf(cfg) !== 'reps') return
  const V = exView(s, e.id ?? '')
  e.sets = liveReramp(e.sets, dropGrid(V, cfg), barFloor(V, e.id), isAssisted(cfg))
}
