// Reading the state an app navigation left on a history entry (navigate(to, { state })).
// A plain function, kept out of hooks.tsx so the many tests that mock the hooks module don't
// have to mock it too.
import type { AppLocation } from './location-store.ts'

/** Reads one screen's optional text from app-owned history entries. */
export function locationStateString({ state }: Pick<AppLocation, 'state'>, key: string): string | undefined {
  if (!state || typeof state !== 'object' || !(key in state)) return
  const value: unknown = Reflect.get(state, key)
  return typeof value === 'string' ? value : undefined
}
