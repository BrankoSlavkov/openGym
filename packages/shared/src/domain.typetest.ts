// Type-only checks of the domain vocabulary (tsc -p packages/shared). Nothing here runs.
import type { ActiveSession, AppState, BuiltWorkout, RoutineSlot, SetRow, StampedMap, DayNote, Workout } from './domain.ts'

const row: SetRow = { w: 100, r: 5, done: true, phase: 'warmup', sides: { L: { w: 50, r: 5 }, R: { w: 50, r: 5 } } }
// @ts-expect-error a typo on a closed shape is caught
const typo: SetRow = { wieght: 100 }
const slot: RoutineSlot = { id: '0025', sets: 3, reps: 5, prog: 'linear', intensifier: { type: 'dropset', count: 2 } }
const notes: StampedMap<DayNote> = { '2026-11-01': { tag: 'sick', _ts: 1 }, '2026-11-02': { _ts: 2 } }
const built: BuiltWorkout = { id: 'w1', d: '2026-11-01', entries: [{ id: '0025', sets: [row] }] }
const saved: Workout = built
const active: ActiveSession = { d: '2026-11-01', entries: [], cur: 0 }
const S: AppState = { unit: 'kg', workouts: [saved], routines: [{ id: 'r', name: 'A', ex: [slot] }], active, dayNotes: notes, someNewerKey: 1 }
export type { S as _S, typo as _typo }
