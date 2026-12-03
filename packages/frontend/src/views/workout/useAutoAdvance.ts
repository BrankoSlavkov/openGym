import { useEffect } from 'react'
import { autoAdvance, type AutoAdvanceInput } from './auto-advance.ts'

// The rule is in auto-advance.ts (shared with createAutoAdvance.solid.ts). Once per rest.
export function useAutoAdvance(input: AutoAdvanceInput) {
  useEffect(() => autoAdvance(input), [input.readyRestEnds])
}
