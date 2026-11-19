// Routines and what schedules them: the slot config, the prescription built from it, the queue,
// the in-app rotation, programmes and session targets.
// Writers: views/RoutineEdit.tsx and sheets.tsx (the exercise config sheet), lib/routines.ts,
// lib/plan-share.ts cleanEx (the fields a plan file carries), lib/coach.ts (Coach proposals).
import type { CopyOrigin, EntryStamps, EpochMs, ExerciseId, ISODate, RoutineId, WeightUnit } from './common.ts'
import type { ByMark, ExerciseMode } from './workout.ts'

/** A progression rule (progression.ts POLICIES). */
export type ProgressionPolicy =
  | 'off'
  | 'linear'
  | 'greyskull'
  | 'double'
  | 'steady'
  | 'triple'
  | 'undulating'
  | 'density'
  | 'ladder'
  | 'time'

/** What a dumbbell or kettlebell weight means: as entered, per bell, or both together (lib/dumbbells.ts). */
export type DbLoadMode = 'as' | 'each' | 'total'

/** A slot's warm-up choice (lib/warmup-ramp.ts): generated, its own rows, or none. Absent follows Settings. */
export type WarmupMode = 'auto' | 'own' | 'none'

/** One row of a warm-up block kept in a routine: the bare bar, or a share of the work weight. */
export interface OwnWarmupRow {
  r: number
  /** Percent of the work weight, 5 to 95; 0 is the body alone on a weighted bodyweight lift. */
  wp?: number
  /** The bare bar. */
  wb?: true
}

/** A planned intensifier (history.ts applyIntensifierPlan, plan-share.ts cleanIntensifier). */
export type Intensifier =
  | { type: 'dropset'; count?: number; pct?: number; on?: 'last' }
  | { type: 'restpause'; totalReps?: number; restSec?: number }
  | { type: 'cluster'; size?: number; restSec?: number }

/**
 * How a superset group runs on the clock (lib/circuit.ts cleanCircuit), carried on every member as
 * `sgCircuit`. Fields by mode: circuit rounds/gap; amrap cap; emom every/count; intervals
 * work/rest/rounds, or the run/walk ladder (program 'runwalk', level, n).
 */
export interface CircuitConfig {
  mode: 'circuit' | 'amrap' | 'emom' | 'intervals'
  rounds?: number
  /** Rest between stations (s). */
  gap?: number
  /** AMRAP time cap (s). */
  cap?: number
  /** EMOM interval length (s) and how many. */
  every?: number
  count?: number
  work?: number
  rest?: number
  program?: 'runwalk'
  level?: number
  /** Finished sessions on this run/walk level. */
  n?: number
  /** The group's rest between rounds, as the player was handed it. */
  roundRest?: number
}

/** What an exercise was in a regular routine before the routine went on the clock (lib/circuit.ts rememberRegular). */
export interface PreType {
  sets?: number
  sg?: string | null
  sgName?: string
  sgRest?: number
}

/** A planned substitute for an exercise (lib/routine-backups.ts). */
export type RoutineBackup = ExerciseId

/**
 * One exercise of a routine (Routine.ex): what to do and how it progresses. Also the base of a
 * session entry's `target` (workout.ts EntryTarget). Only what was set is written.
 */
export interface RoutineSlot {
  id: ExerciseId
  sets?: number
  /** Logging mode when it differs from the catalogue's; unknown tokens read as reps (workout-model.ts normalizeMode). */
  mode?: ExerciseMode | (string & {})
  reps?: number
  /** Rep range for double/triple/steady progression and ladders. */
  repsMin?: number
  repsMax?: number
  /** Triple progression's set ceiling. */
  setsMax?: number
  /** Planned load in the profile unit. */
  weight?: number
  /** Timed: seconds per set. */
  sec?: number
  /** Cardio: minutes, km/h, grade and machine level. */
  min?: number
  speed?: number
  incline?: number
  level?: number
  /** Distance: metres per set. */
  m?: number
  /** An assistance machine: the load is help, less is harder (lib/exercises.ts isAssisted). */
  assisted?: boolean
  /** Overrides the catalogue's bodyweight flag. */
  bodyweight?: boolean
  /** Trained one side at a time (per-side rows, issue #60). */
  side?: boolean
  prog?: ProgressionPolicy
  /** Load step for reps work, seconds step for timed work. */
  inc?: number
  /** Deload factor, 0.5 to 0.95; absent is 0.9 (progression.ts deloadFactorOf). */
  deloadFactor?: number
  /** Back-off sets: work rows step down from the top set (lib/backoff.ts). */
  backoff?: boolean
  /** The last work set is taken to failure. */
  lastToFailure?: boolean
  /** Shorter rests' floor (s), density progression. */
  restMin?: number
  dbLoad?: DbLoadMode
  /** This exercise's rest (s); restOff is "no timer". */
  restSec?: number
  restOff?: boolean
  warmupRestSec?: number
  warmupRestOff?: boolean
  /** The break between the two sides of a per-side set. */
  sideRestSec?: number
  sideRestOff?: boolean
  /** The rest before the next exercise after this one (s); nextRestOff is "no timer" (lib/supersetFlow.ts). */
  nextRestSec?: number
  nextRestOff?: boolean
  /** Pyramid: one target per set (a number or 'max'), its rests and its weights. */
  pyramid?: (number | 'max')[]
  pyramidRest?: number[]
  pyramidWeight?: number[]
  /** Older ramp-set count (history.ts buildSets). */
  warmupSets?: number
  warmup?: WarmupMode
  warmupRows?: OwnWarmupRow[]
  intensifier?: Intensifier
  /** The lifting tempo, e.g. '3-1-1-0' (lib/tempo.ts). */
  tempo?: string
  /** A timed slot's holds start by themselves (true) or never (false); absent follows S.autoHolds (lib/auto-holds.ts). */
  autoHold?: boolean
  /** Band ids each set starts with (lib/bands.ts). */
  bands?: string[]
  /** Planned substitutes, catalogue ids (lib/routine-backups.ts). */
  subs?: RoutineBackup[]
  /** A backup's own plan, keyed by the backup's id (lib/routine-backups.ts); no id, subs or superset fields. */
  subCfg?: Record<ExerciseId, Omit<RoutineSlot, 'id' | 'subs' | 'subCfg' | 'sg' | 'sgName' | 'sgRest' | 'sgCircuit'>>
  /** Superset group id, and the group's name, rest between rounds and clock (on every member). */
  sg?: string
  sgName?: string
  sgRest?: number
  sgCircuit?: CircuitConfig
  /** The routine's tip for this exercise (#1003). */
  note?: string
  preType?: PreType
}

/** A workout template in S.routines. */
export interface Routine extends EntryStamps {
  origin?: CopyOrigin
  id: RoutineId
  name: string
  /** The routine's icon (lib/glyphs.ts). */
  emoji?: string
  ex: RoutineSlot[]
  /** The routine's default progression rule for its slots. */
  prog?: ProgressionPolicy
  /** A deload or rehab routine: none of its sessions count for progression. */
  excludeFromProgression?: boolean
  /** Starred (lib/routine-favs.ts); written only when on. */
  fav?: true
  /** Folder name in Plan (lib/routine-folders.ts); absent is no folder. */
  folder?: string
  /** Set when a trainer assigned or changed it (docs/TRAINERS.md). */
  _by?: ByMark
}

/**
 * The prescription for one exercise (progression.ts nextPrescription, session-start.ts planEntry).
 * `why` is a copy template and its arguments (lib/progression-copy.ts whyText).
 */
export interface Prescription {
  policy?: ProgressionPolicy
  kind?: 'first' | 'up' | 'hold' | 'deload' | 'off' | 'ladder' | 'deloadweek' | 'programme'
  weight?: number
  reps?: number
  sets?: number
  sec?: number
  rowReps?: number[]
  /** Density progression's rest (s). */
  rest?: number
  /** The undulating day index. */
  dup?: number
  /** A ladder's next exercise. */
  next?: ExerciseId
  why?: [template: string, ...args: unknown[]]
  /** A programme or deload week's marks for the workout screen. */
  prog?: { pct?: number; week?: number; weeks?: number; rpe?: number; deload?: boolean }
}

/**
 * A planner's floating week (lib/queue.ts): the sessions as an ordered list, the first undone one
 * is today's. Written by an API client, or by the in-app rotation (then `rotationId` is set).
 */
export interface Queue {
  ids: RoutineId[]
  /** When it was applied (ms); a workout started at or after it is this pass's. */
  since: EpochMs
  startsOn: ISODate
  label: string
  /** Only workouts started after `since` count (Plan's "Start new pass"). */
  strict?: true
  rotationId?: string
}

/** A loop step that is a rest day (lib/rotation.ts REST). */
export type RestStep = 'rest'

/** The in-app rotation's definition (lib/rotation.ts); it only ever feeds S.queue. */
export interface Rotation {
  id: string
  sequence: (RoutineId | RestStep)[]
  label: string
  at?: EpochMs
}

/** Which scheduling screen Home and Plan show (lib/rotation.ts scheduleModeOf). */
export type ScheduleMode = 'week' | 'rotation'

/** One week of a programme (lib/programmes.ts): its intensity, and per exercise a %1RM or RPE. */
export interface ProgrammeWeek {
  deload?: boolean
  rpe?: number
  /** Keyed by exercise id, or 'routineId:exerciseId' for one routine's slot. */
  t?: Record<string, { pct?: number; rpe?: number }>
}

/** A training block in S.programmes (lib/programmes.ts). */
export interface Programme {
  id: string
  name: string
  goal?: string
  /** When it was made or last changed (ms). */
  at?: EpochMs
  weeks: ProgrammeWeek[]
  /** Weekday schedule: getDay() index to routine ids. */
  days?: Record<string, RoutineId[]>
  /** Loop schedule, as a rotation's. */
  sequence?: (RoutineId | RestStep)[]
  /** Where it came from (a plan file, the Coach). */
  src?: string
}

/** The plan a running programme put aside, put back when it ends (lib/programmes.ts). */
export interface ProgrammeSaved {
  week?: Record<string, RoutineId | RoutineId[]>
  scheduleMode?: ScheduleMode | null
  rotation?: Rotation | null
  /** Whether a pass was running. Older documents can carry the queue itself. */
  pass?: boolean | Queue | null
}

/** The programme that is running (S.programme). */
export interface ProgrammeRun {
  id: string
  startedOn: ISODate
  pausedOn?: ISODate
  /** Which time through the block this is. */
  cycle: number
  /** The %1RM added for a repeat run. */
  bump: number
  saved?: ProgrammeSaved
}

/** One row of a session target: reps or a hold, with its rest and warm-up mark. */
export interface SessionTargetRow {
  w?: number
  r?: number
  sec?: number
  rest?: number
  warmup?: true
}

/**
 * A coach's or planner's exact rows for one scheduled workout (lib/session-targets.ts), keyed by
 * id in S.sessionTargets.
 */
export interface SessionTarget {
  rid: RoutineId
  d: ISODate
  unit: WeightUnit
  by?: string
  ex: { id: ExerciseId; slot?: number; rows: SessionTargetRow[] }[]
  /** The workout that used it, once finished. */
  used?: string
}
