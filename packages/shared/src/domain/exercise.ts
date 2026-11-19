// Exercises: the catalogue's rows, the user's own (S.customEx) and the per-exercise settings maps.
// Readers: lib/exercises.ts (EXIDX, allExercises), lib/muscles.ts, lib/exercise-merge.ts.
import type { CopyOrigin, EntryStamps, ExerciseId, MediaRef, Stamped, WeightUnit } from './common.ts'
import type { DbLoadMode } from './routine.ts'

/** The catalogue's kinds of exercise (lib/exercises.ts CATEGORIES); custom exercises carry none. */
export type ExerciseCategory =
  | 'strength'
  | 'calisthenics'
  | 'plyometrics'
  | 'yoga'
  | 'stretching'
  | 'isometric'
  | 'cardio'
  | 'mobility'
  | 'rehab'
  | 'olympic'
  | 'pilates'
  | 'combat'

/**
 * The fields every exercise may have, built-in or custom. Short names are the catalogue's
 * (scripts/catalogue/build.ts): n name, bp body part, eq equipment, tg target muscle, mg main
 * group, sm secondary muscles.
 */
export interface ExerciseBase {
  id: ExerciseId
  n: string
  bp: string
  eq: string
  tg?: string
  mg?: string
  sm?: string[]
  /** The drawn muscle model (lib/exercise-muscle-map.json, or the custom form). */
  primaries?: string[]
  secondaries?: string[]
  muscleWeights?: Record<string, number>
}

/** A row of the generated catalogue (lib/exercises-data.ts EXDB), with the muscle-map layer applied. */
export interface CatalogueExercise extends ExerciseBase {
  /** Still and animation file names under /exercise-media/. */
  img?: string
  gif?: string
  cat?: ExerciseCategory
  /** The machine kind (catalogue machineKind). */
  mk?: string
  /** A timed hold (1). */
  hd?: number
  /** Tracked by distance (1). */
  ds?: number
  /** Kit it needs beyond `eq`. */
  nd?: string[]
  /** The female and male drawings' ids. */
  fv?: string
  mv?: string
}

/**
 * One exercise the user made (S.customEx; sheets.tsx CustomExForm). `mv` here is the muscle model
 * version (lib/muscles.ts MUSCLE_MODEL), not the catalogue's male variant.
 */
export interface CustomExercise extends Omit<ExerciseBase, 'eq'>, EntryStamps {
  origin?: CopyOrigin
  /** Shared plans from older versions may omit equipment. */
  eq?: string
  custom: true
  desc?: string
  /** Every muscle it trains, primaries first. */
  muscleGroups?: string[]
  aliases?: string[]
  /** Kit tags it needs ('Sandbag'), lib/equipment.ts. */
  kit?: string[]
  /** Its own photo, GIF or video. */
  media?: MediaRef
  /** One link, http(s) only. */
  url?: string
  mv?: number
}

/** Any exercise the library lists. */
export type Exercise = CatalogueExercise | CustomExercise

/** How an exercise is plate-loaded when the equipment does not say (S.loadKind, lib/plates.ts). */
export type LoadKind = 'pairs' | 'single' | 'none'

/** S.loadKind[exId]: null goes back to the equipment's own loading. */
export type LoadKindChoice = Stamped<{ kind?: LoadKind | null }>
/** S.dbLoad[exId]: what a dumbbell weight means for this exercise (lib/dumbbells.ts). */
export type DbLoadChoice = Stamped<{ mode?: DbLoadMode | null }>
/** S.exUnit[exId]: the exercise's own weight unit, null for the profile's (lib/ex-unit.ts). */
export type ExUnitChoice = Stamped<{ unit?: WeightUnit | null }>
/** S.stackWeights[exId]: a machine's own weight stack, lightest first (lib/dumbbells.ts). */
export type StackWeights = Stamped<{ unit?: WeightUnit; weights?: number[] }>
/** S.exMerged[fromId]: where a merged exercise went; `into: null` after an Undo (lib/exercise-merge.ts). */
export type ExerciseMergeRecord = Stamped<{ into?: ExerciseId | null }>
/** S.exGym[exId]: an exercise kept per gym, and its machine brand at each gym (lib/gym-split.ts). */
export type ExerciseGymSplit = Stamped<{ split?: boolean; brands?: Record<string, string> }>
/** S.exMedia[exId]: your own photo or video on a built-in exercise (lib/ex-media.ts). */
export type ExerciseMediaChoice = Stamped<{ m?: MediaRef; show?: 'own' | 'stock' }>
/** S.balanceOverrides['templateId:roleId']: the exercise chosen for a role, null once cleared. */
export type BalanceOverride = Stamped<{ id?: ExerciseId | null }>

/** The kept working weight of an exercise (S.exWeights): its best load and the day of it. */
export interface ExerciseWeight {
  w?: number
  d?: string
}

/** One of the lifter's resistance bands (S.bands, lightest first; lib/bands.ts). */
export interface Band {
  id: string
  name: string
  color?: string
  /** Resistance in kg, when known. */
  kg?: number
  /** The maker's level ("Level 3", "Heavy"). */
  level?: string
}

/** A chain of bodyweight progressions (S.ladders; lib/ladders.ts). */
export interface Ladder {
  id: string
  name?: string
  steps: ExerciseId[]
}

/** Defaults for a newly added exercise as stored (S.newExDefaults); lib/new-ex-defaults.ts clamps and fills them. */
export interface NewExDefaultsSetting {
  sets?: number
  reps?: number
  sec?: number
}
