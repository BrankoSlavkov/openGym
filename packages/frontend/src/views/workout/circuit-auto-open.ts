// A routine that is one circuit and nothing else (Plan → routine → Routine type) opens on its
// player, ready to start: that is the whole point of it. Once per workout, and only before any set.
// React's useCircuitAutoOpen and the Solid createCircuitAutoOpen call this when the workout changes.
import { useStore } from '../../store/useStore.ts'
import { supersetUnits } from '../../lib/history.ts'
import { circuitOf } from '../../lib/circuit.ts'
import { useCircuit } from '../../store/useCircuit.ts'

// Workouts whose circuit player already opened by itself, so closing it sticks.
const circuitAutoOpened = new Set<string | null | undefined>()

/** Opens the circuit player for a live one-circuit workout the first time it is shown. */
export function circuitAutoOpen(): void {
  const live = useStore.getState().S.active
  if (!live || live.editingWorkoutId || live.backfill || circuitAutoOpened.has(live.id)) return
  const us = supersetUnits(live.entries || [])
  const only = us[0]
  if (us.length !== 1 || !only || !circuitOf(live.entries, only, { onTarget: true })) return
  if (live.entries.some((e) => e.sets?.some((x) => x.done))) return
  circuitAutoOpened.add(live.id)
  if (!useCircuit.getState().run && only[0] !== undefined) useCircuit.getState().openAt(only[0])
}
