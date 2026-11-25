import type { AppState } from '../lib/domain-types.ts'
import type { ProfileState } from '../store/useStore.ts'

/** These view tests deliberately render older saved profiles before defaults were filled in.
 * Keep their omitted settings intact so the view's fallback behavior remains under test. */
export function legacyProfileFixture(state: AppState): ProfileState {
  return state as ProfileState
}

/** Old routine documents stored “no emoji” as JSON null; retain that input in fallback tests. */
export const legacyMissingEmoji = JSON.parse('null') as string
