import { useEffect } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { circuitAutoOpen } from './circuit-auto-open.ts'

// The rule is in circuit-auto-open.ts (shared with createCircuitAutoOpen.solid.ts).
export function useCircuitAutoOpen(A: ActiveSession) {
  useEffect(circuitAutoOpen, [A.id])
}
