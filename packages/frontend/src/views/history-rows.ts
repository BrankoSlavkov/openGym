// What History lists (migration-plan.md, C2: moved out of History.tsx, unchanged), newest first:
// every workout, and in between them the days off you left a note on (#261) and the recovery
// sessions (sauna, ice bath, lib/recovery-sessions.ts). A note on a day that has a workout too stays
// in the day sheet; the workout speaks for that day. A recovery session is always its own row, and so
// is an activity (a run, a match: lib/activities.ts).
import type { AppState } from '../lib/domain-types.ts'
import { dayNoteOf } from '../lib/day-notes.ts'
import { recoverySessionsOf } from '../lib/recovery-sessions.ts'
import { activitiesOf } from '../lib/activities.ts'

export function historyRows(S: AppState) {
  const trained = new Set((S.workouts || []).map((w) => w?.d))
  const notes = Object.keys(S.dayNotes || {})
    .filter((d) => !trained.has(d))
    .flatMap((d) => {
      const note = dayNoteOf(S, d)
      return note ? [{ d, note }] : []
    })
  const rows = [
    ...(S.workouts || []).map((w) => ({ d: w.d ?? '', w })),
    ...notes,
    ...recoverySessionsOf(S).map((r) => ({ d: r.d, rec: r })),
    ...activitiesOf(S).map((a) => ({ d: a.d, act: a })),
  ]
  // Stable, so workouts keep the order they are stored in (by day, then start) within a day.
  return rows
    .map((r, i) => [r, i] as const)
    .sort((a, b) => (a[0].d < b[0].d ? 1 : a[0].d > b[0].d ? -1 : b[1] - a[1]))
    .map(([r]) => r)
}

export type HistoryRow = ReturnType<typeof historyRows>[number]

/** A row's identity across redraws: the workout, session or activity id, or the noted day. */
export const historyRowKey = (r: HistoryRow) =>
  'w' in r ? 'w-' + r.w.id : 'rec' in r ? 'rec-' + r.rec.id : 'act' in r ? 'act-' + r.act.id : 'note-' + r.d
