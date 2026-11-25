import { modeName, MODE_HINT } from '../../lib/circuit-copy.ts'
import type { CircuitConfig } from '../../lib/domain-types.ts'

/** A group's name, rest and how it runs, as the superset sheet edits them. */
export interface GroupMeta {
  name?: string
  rest?: number
  circuit?: CircuitConfig | null
}
// The circuit modes a routine type can be (CircuitConfig.mode); 'runwalk' and 'regular' are not.
export const CIRCUIT_MODES: readonly string[] = ['circuit', 'amrap', 'emom', 'intervals']
export const isCircuitMode = (v: string): v is CircuitConfig['mode'] => CIRCUIT_MODES.includes(v)
export const MODE_HINT_BY_NAME: Record<string, string | undefined> = MODE_HINT
// A routine type's name in the Routine type picker.
export const typeName = (v: string) =>
  v === 'regular' ? 'Regular' : modeName(v === 'runwalk' ? { program: 'runwalk' } : isCircuitMode(v) ? { mode: v } : {})
