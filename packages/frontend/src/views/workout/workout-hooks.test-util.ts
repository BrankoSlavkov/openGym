// A live session in the real store, for the tests of the workout screen's plain cores and Solid
// primitives (auto-advance.ts, createAutoAdvance.solid.ts and the rest beside them).
import type { ActiveEntry, ActiveSession } from '../../lib/domain-types.ts'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import type { Update } from './store-types.ts'

/** An entry of `done.length` reps sets, ticked as given. */
export const entry = (id: string, done: boolean[], extra: Partial<ActiveEntry> = {}): ActiveEntry => ({
  id,
  target: { sets: done.length, reps: 5, weight: 60 },
  sets: done.map((d) => ({ w: 60, r: 5, done: d })),
  ...extra,
})

/** A timed entry (a plank) of `done.length` 30 s holds. */
export const timedEntry = (id: string, done: boolean[]): ActiveEntry => ({
  id,
  target: { sets: done.length, sec: 30, mode: 'time' },
  sets: done.map((d) => ({ sec: 30, done: d })),
})

/** Puts a fresh profile with this session into the store; returns the profile. */
export function startSession(
  entries: ActiveEntry[],
  extra: Partial<ActiveSession> = {},
  profile: Partial<ProfileState> = {},
  user: unknown = null,
): ProfileState {
  const S: ProfileState = { ...JSON.parse(JSON.stringify(DEF)), ...profile }
  S.active = { id: 'hooks-test', d: '2026-12-03', start: 1, name: 'Test', cur: 0, entries, ...extra } as ActiveSession
  useStore.setState({ S, user } as Partial<ReturnType<typeof useStore.getState>>)
  return S
}

/** The store's write as the screen is handed it, without the sync behind it. */
export const update: Update = (mut) => {
  const S = JSON.parse(JSON.stringify(useStore.getState().S)) as ProfileState
  mut(S)
  useStore.setState({ S })
}

export const live = () => useStore.getState().S.active
