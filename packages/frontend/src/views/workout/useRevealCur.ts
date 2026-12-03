import { useEffect } from 'react'
import { revealCurAfterMove, type RevealCurInput } from './reveal-cur.ts'

// The rule is in reveal-cur.ts (shared with createRevealCur.solid.ts). Whenever the marker moves.
export function useRevealCur({ cur, ...input }: RevealCurInput & { cur: number }) {
  useEffect(() => revealCurAfterMove(input), [cur])
}
