// What GymOfList and the list-unit switch decide, for the React (GymOfList.tsx) and Solid
// (GymOfList.solid.tsx, list-unit.solid.tsx) sides alike (migration-plan.md, B1).
import type { ProfileState } from '../../../store/useStore.ts'
import { profileUnit } from '../../../lib/ex-unit.ts'
import { gymsOf, gymLabel, copyInventory, gymHasStack, type INV_KEYS } from '../../../lib/gym-inventory.ts'
import type { EquipProfile, WeightUnit } from '../../../lib/domain-types.ts'
import { toast, update } from './store.ts'

export type InventoryKind = (typeof INV_KEYS)[number]

/** Whether some exercise is pinned to the unit the profile does not use, so both lists are offered. */
export const otherUnitInUse = (live: ProfileState) => {
  const home = profileUnit(live)
  return Object.values(live.exUnit || {}).some((v) => (v?.unit === 'kg' || v?.unit === 'lb') && v.unit !== home)
}

/** The profile read as `unit`'s list: itself for the home unit, else a copy with that unit. */
export const listStateIn = (live: ProfileState, unit: WeightUnit): ProfileState =>
  unit === profileUnit(live) ? live : { ...live, unit }

/** The other gyms a list can be copied from; with `exId`, only those that have its machine stack. */
export const copySources = (S: ProfileState, gym: EquipProfile, exId: string | null) =>
  gymsOf(S).filter((p) => p.id !== gym.id && (exId == null || gymHasStack(S, p.id, exId)))

/** The confirm text for copying `from`'s list over `gym`'s. */
export const copyConfirmText = (from: EquipProfile, gym: EquipProfile) => ({
  title: `Copy from ${gymLabel(from)}?`,
  message: `This replaces the list at ${gymLabel(gym)}.`,
  confirmText: 'Copy',
})

/** Copies `from`'s list of this kind into the active gym, and says so. */
export function copyListFrom(from: EquipProfile, kind: InventoryKind, exId: string | null) {
  update((s) => {
    copyInventory(s, from.id, kind, { exId })
  })
  toast(`Copied from ${gymLabel(from)}`)
}
