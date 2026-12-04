// What the running workout screen works out from the session (ActiveWorkout.tsx and its
// parts), as plain functions with tests beside them: which layout, which exercise is current, a
// superset's heading, whether there is volume to show, what the finish button says.
import type { ActiveSession, AppState, SetRow } from '../../lib/domain-types.ts'
import { isBw, modeOf, sessionVolume } from '../../lib/history.ts'
import { supersetMeta } from '../../lib/superset-meta.ts'
import { circuitOf } from '../../lib/circuit.ts'
import { circuitLine } from '../../lib/circuit-copy.ts'
import { fmtRest } from '../../lib/duration.ts'
import { isWarmupRow } from '../../lib/workout-model.ts'

export type ScreenView = 'cards' | 'list' | 'compact' | 'focus'

/** The layout: the session's own choice, else the profile's; anything unknown reads as cards. */
export function screenView(A: Pick<ActiveSession, 'workoutView'>, S: Pick<AppState, 'workoutView'>) {
  const requested = A.workoutView || S.workoutView
  const view: ScreenView =
    requested === 'list' || requested === 'compact' || requested === 'focus' ? requested : 'cards'
  return {
    view,
    listMode: view === 'list' || view === 'compact',
    focusMode: view === 'focus',
    dense: view === 'compact',
  }
}

/** The marker, kept on an entry that exists (0 for an empty session or a broken value). */
export function clampCur(A: Pick<ActiveSession, 'cur' | 'entries'>): number {
  const max = Math.max(0, A.entries.length - 1)
  return A.cur !== undefined && Number.isInteger(A.cur) ? Math.min(Math.max(A.cur, 0), max) : 0
}

/** A superset's heading: its own name and rest between rounds when it has them (#292); a circuit says what it is. */
export function supersetTitle(entries: ActiveSession['entries'], u: number[]): string {
  const m = supersetMeta(entries, u, { onTarget: true })
  const circ = circuitOf(entries, u, { onTarget: true })
  if (circ) return m.name ? `${m.name} · ${circuitLine(circ)}` : circuitLine(circ)
  if (m.rest > 0) return `${m.name || 'Superset'} · back-to-back, ${fmtRest(m.rest)} rest after each round`
  return m.name
    ? `${m.name} · do these back-to-back, rest when done`
    : 'Superset · do these back-to-back, rest when done'
}

/**
 * The volume so far (#774) and whether to show it: from the first second whenever the session
 * holds something to weigh, so nothing moves when the first set is ticked. Runs, holds and
 * bodyweight work alone have no tonnage.
 */
export function sessionWeight(A: ActiveSession, S: AppState): { vol: number; weighable: boolean } {
  const vol = sessionVolume(A, S)
  const weighable =
    vol > 0 ||
    A.entries.some((e) => {
      const c = { ...(e.target || {}), id: e.id }
      return modeOf(c) === 'reps' && !isBw(c)
    })
  return { vol, weighable }
}

/** The footer's finish button: full once every exercise is done, before that the quiet early way out. */
export function finishLine(A: Pick<ActiveSession, 'entries'>, editing: boolean): { allDone: boolean; label: string } {
  const exDone = A.entries.filter((e) => e.sets?.length && e.sets.every((s) => s.done)).length
  const allDone = A.entries.length > 0 && exDone === A.entries.length
  const label = editing
    ? 'Save changes'
    : allDone
      ? 'Finish workout'
      : `Finish workout early · ${exDone + '/' + A.entries.length} exercises`
  return { allDone, label }
}

/** Whether an exercise still has a work set to do: the Coach is offered only then. */
export function hasOpenWorkSet(sets: readonly SetRow[] | undefined): boolean {
  return (sets || []).some((x) => !isWarmupRow(x) && !x.done)
}
