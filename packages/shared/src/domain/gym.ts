// Gyms and their kit: equipment profiles and the plate, dumbbell, bar and stack inventories.
// lib/gym-inventory.ts keeps the top-level S.plates/dumbbells/barDefaults/stackWeights as the
// active gym's working copy and each profile's own copy in step.
import type { CopyOrigin, EntryStamps, EpochMs, ExerciseId, WeightUnit } from './common.ts'
import type { StackWeights } from './exercise.ts'

/**
 * Plates owned in one unit: size to pairs (a key like '20' or '1.25'), stamped as a whole
 * (lib/plates.ts). Absent or without sizes is the standard set.
 */
export type PlateCounts = { _ts?: EpochMs } & { [size: string]: number | undefined }
/** S.plates: per unit, as last edited. */
export type PlateInventory = Partial<Record<WeightUnit, PlateCounts>>

/** Single dumbbells owned in one unit, lightest first (lib/dumbbells.ts). */
export interface DumbbellList {
  weights?: number[]
  _ts?: EpochMs
}
/** S.dumbbells: per unit, plus the "I own no dumbbells" switch under `none`. */
export interface DumbbellInventory {
  kg?: DumbbellList
  lb?: DumbbellList
  none?: { on?: boolean; _ts?: EpochMs }
}

/** S.barDefaults: your bars' weights per unit, by bar type ('olympic barbell': 20), lib/bar.ts. */
export type BarDefaults = Partial<Record<WeightUnit, Record<string, number>>>

/** The bench a profile-less setup has (S.bench, lib/equipment.ts). Absent is 'adjustable'. */
export type BenchSetting = 'adjustable' | 'flat' | 'none'

/** One gym or home in S.equipProfiles (lib/equipment.ts newProfile, lib/gym-inventory.ts). */
export interface EquipProfile extends EntryStamps {
  origin?: CopyOrigin
  id: string
  name: string
  /** The catalogue equipment it has. */
  equipment: string[]
  /** Which accessory migration it has seen (lib/equipment.ts ACC_V). */
  accV?: number
  /** Machine kinds it has (lib/machine-kinds.ts); empty or absent is all of them. */
  machines?: string[]
  /** Kit tags beyond the catalogue's ('Sandbag', 'Rings'). */
  kit?: string[]
  noDumbbells?: boolean
  bench?: BenchSetting
  /** The gym's own inventories, same shapes as the top-level fields. */
  plates?: PlateInventory
  dumbbells?: DumbbellInventory
  barDefaults?: BarDefaults
  stackWeights?: Record<ExerciseId, StackWeights>
}

/** S.gymNotes['gymId|exId' or 'gymId|*']: a note pinned at one gym (lib/journal.ts). */
export interface GymNote {
  text?: string
}
