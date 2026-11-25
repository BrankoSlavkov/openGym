import type { ProfileState } from '../store/useStore.ts'
import { ACCENT_NAMES } from './format.ts'
import { CUSTOM, accentKey } from './accent.ts'

// What the chosen accent is called: a preset's colour name, or the user's own.
export function accentLabel(S: ProfileState) {
  const k = accentKey(S)
  return k === CUSTOM ? 'Your own color' : ACCENT_NAMES[k] || 'Green'
}
