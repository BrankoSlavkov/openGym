// Shared shapes of the persisted profile document (store/useStore.ts `S`) and everything in it.
// Type-only: nothing here exists at run time, so plain Node (api/, mcp/) strips it away.
//
// Split by area under ./domain/. Old backups and other devices carry older shapes, so persisted
// fields stay optional; only the top-level AppState keeps an index signature (unknown keys are
// kept as they are). Inner shapes are closed so a typo is caught.
export type * from './domain/common.ts'
export type * from './domain/workout.ts'
export type * from './domain/routine.ts'
export type * from './domain/exercise.ts'
export type * from './domain/body.ts'
export type * from './domain/gym.ts'
export type * from './domain/settings.ts'
export type * from './domain/coach.ts'
export type * from './domain/sync.ts'
export type * from './domain/state.ts'
