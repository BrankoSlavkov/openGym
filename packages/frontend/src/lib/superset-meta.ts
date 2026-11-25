// A superset's own name and its rest between rounds (#292). Carried on every member of the group
// (`sgName`, `sgRest` on a routine exercise, so on an entry's `target` once a session starts):
// a reorder, a member taken out or the routine copied into a session keeps them without a second
// structure to keep in step. The first member that has a value speaks for the group.
import type { CircuitConfig, RoutineSlot } from './domain-types.ts'

export const SG_NAME_MAX = 40

/** The superset fields a slot (or a session entry's target) carries. */
type SgFields = Pick<RoutineSlot, 'sgName' | 'sgRest'>
/** Anything that sits in a superset and carries its meta: a routine slot, or a saved entry. */
export type SupersetMember = { sg?: string | null } & Partial<Pick<RoutineSlot, 'sgName' | 'sgRest' | 'sgCircuit'>>
/** A routine slot, or a session entry whose target holds the slot's fields. */
export type SupersetItem = SgFields & { target?: SgFields | null }

const fieldsOf = (item: SupersetItem | null | undefined, onTarget: boolean): SgFields =>
  (onTarget ? item?.target : item) || {}

/** { name, rest } of the group of `unit` (indices into `list`); `onTarget` for session entries. */
export function supersetMeta(
  list?: readonly (SupersetItem | null | undefined)[] | null | undefined,
  unit?: readonly number[] | null | undefined,
  { onTarget = false }: { onTarget?: boolean } = {},
): { name: string; rest: number } {
  let name = '',
    rest = 0
  for (const idx of unit || []) {
    const f = fieldsOf(list?.[idx], onTarget)
    if (!name && typeof f.sgName === 'string' && f.sgName.trim()) name = f.sgName.trim().slice(0, SG_NAME_MAX)
    if (!rest && Number(f.sgRest) > 0) rest = Math.round(Number(f.sgRest))
  }
  return { name, rest }
}

/** Writes name and rest onto every member of group `sg` in a routine's `ex`; empty clears. */
export function setSupersetMeta<T extends SupersetMember[] | null | undefined>(
  ex: T,
  sg?: string | null | undefined,
  { name = '', rest = 0 }: { name?: string | null; rest?: number | null } = {},
): T {
  const clean = String(name || '')
    .trim()
    .slice(0, SG_NAME_MAX)
  const sec = Number(rest) > 0 ? Math.round(Number(rest)) : 0
  for (const e of ex || []) {
    if (!e || !sg || e.sg !== sg) continue
    if (clean) e.sgName = clean
    else delete e.sgName
    if (sec) e.sgRest = sec
    else delete e.sgRest
  }
  return ex
}

/** A member that joined or left a group: it takes the group's meta, or drops what it carried. */
export function syncSupersetMeta<T extends SupersetMember[] | null | undefined>(ex: T): T {
  const groups = new Map<string, { name: string; rest: number; circuit: CircuitConfig | null }>()
  for (const e of ex || []) {
    if (!e?.sg) {
      if (e) {
        delete e.sgName
        delete e.sgRest
        delete e.sgCircuit
      }
      continue
    }
    const g = groups.get(e.sg) || { name: '', rest: 0, circuit: null }
    if (!g.name && e.sgName) g.name = e.sgName
    if (!g.rest && Number(e.sgRest) > 0) g.rest = Number(e.sgRest)
    // A circuit (lib/circuit.js) follows its members the same way: one that joins takes it.
    if (!g.circuit && e.sgCircuit && typeof e.sgCircuit === 'object') g.circuit = e.sgCircuit
    groups.set(e.sg, g)
  }
  for (const [sg, g] of groups) {
    setSupersetMeta(ex, sg, g)
    for (const e of ex || [])
      if (e?.sg === sg) {
        if (g.circuit) e.sgCircuit = { ...g.circuit }
        else delete e.sgCircuit
      }
  }
  return ex
}
