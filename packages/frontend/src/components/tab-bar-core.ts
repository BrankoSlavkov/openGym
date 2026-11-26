// The tab bar's decisions, without the drawing (TabBar.solid.tsx): which tab a screen lights, and
// what a tap on Start does. Plain, so they read the same as before the move to Solid.
import type { RoutineId } from '../lib/domain-types.ts'
import type { ProfileState as AppState } from '../store/useStore.ts'
import { effectiveRoutineIds, effectiveRoutines } from '../lib/history.ts'
import { todayISO } from '../lib/format.ts'
import { dayApart, nextSessionIds } from '../lib/day-sessions.ts'

// How long a press on Start is held before it opens the picker instead (#930).
export const START_HOLD_MS = 450

// A screen without a tab of its own lights the tab it is opened from (Muscles from both).
const PARENT: Record<string, string> = {
  history: 'stats',
  'structural-balance': 'stats',
  tools: 'stats',
  'progress-photos': 'stats',
  measurements: 'stats',
  settings: 'home',
  muscles: 'library',
  trainer: 'home',
}
/** The first path segment ('home' for none), and the tab it lights besides its own. */
export const tabOf = (pathname: string) => pathname.split('/')[1] || 'home'
export const parentTab = (cur: string, from: string | undefined) =>
  cur === 'muscles' && from === '/stats' ? 'stats' : PARENT[cur]

/** A live session stepped away from: Start shows its running time. */
export const isRunning = (S: AppState, cur: string) =>
  !!S.active && cur !== 'workout' && !S.active.editingWorkoutId && !S.active.backfill && (S.active.start ?? 0) > 0

/** Start's word when no clock shows. */
export const startLabel = (S: AppState, cur: string) =>
  S.active ? (cur === 'workout' ? 'Workout' : S.active.editingWorkoutId ? 'Edit workout' : 'Resume') : 'Start'

/**
 * What a tap on Start does with no workout running: 'pick' (Settings → Workout → Start button
 * asks every time, #930), the routine ids to start, or null for the workout screen (the chooser).
 */
export function startTarget(S: AppState, canPick: boolean): 'pick' | RoutineId[] | null {
  if (S.active) return null
  if (S.startPick === 'ask' && canPick) return 'pick'
  // A day trained separately (#908) starts its next session not done yet.
  if (dayApart(S, todayISO())) return nextSessionIds(S, todayISO()) || null
  // A weekday can hold several routines; start the combined session if any of them has
  // exercises, otherwise fall through to the picker.
  if (effectiveRoutines(S, todayISO()).some((r) => r.ex.length)) return effectiveRoutineIds(S, todayISO())
  return null
}
