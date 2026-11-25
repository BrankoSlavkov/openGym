// Logged sets, workout entries, finished workouts and the session in progress.
// Writers: lib/workout-model.ts (row shapes), lib/session-start.ts (a built entry),
// lib/finish-workout.ts buildCompletedWorkout (the saved workout), sheets.tsx beginWorkout (`active`).
import type { EntryStamps, EpochMs, ExerciseId, ISODate, MediaRef, RoutineId } from './common.ts'
import type { CircuitConfig, Prescription, RoutineSlot } from './routine.ts'

/** A row's phase. Legacy rows carry `warmup: true` instead (workout-model.ts phaseForSet). */
export type SetPhase = 'warmup' | 'work'
/** Stored phases also include legacy aliases and unknown strings normalized by phaseForSet. */
export type StoredSetPhase = SetPhase | (string & {})
/** A row's shape beyond warm-up/work (workout-model.ts setType). Absent is 'straight'. */
export type SetType = 'straight' | 'dropset' | 'restpause'
/** A stored row's `type`: anything unknown reads as 'straight' (workout-model.ts setType). */
export type StoredSetType = SetType | (string & {})
/** How a row is logged when it says so itself (workout-model.ts modeForSet). */
export type ExerciseMode = 'reps' | 'time' | 'cardio' | 'distance'
/** The colour tags a set can carry (lib/set-tags.ts SET_TAGS). */
export type SetTag = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple'

/** One weight drop of a drop-set (workout-model.ts addDrop). */
export interface SetDrop {
  w: number
  r: number
}
/** One short-rest burst of a rest-pause or cluster set (workout-model.ts addCluster). */
export interface SetCluster {
  r: number
  /** Older saved bursts may not record the rest duration. */
  restSec?: number
}

/**
 * One limb of a per-side row (workout-model.ts sideOf): its own load, reps, effort and tick, and
 * its own drop-set or rest-pause shape.
 */
export interface SetSide {
  /** Completion time of this side, when recorded independently. */
  at?: EpochMs
  w?: number
  r?: number
  done?: boolean
  rir?: number
  rpe?: number
  /** 'manual' once the load was typed by hand (live session only, stripped at finish). */
  weightOrigin?: 'manual'
  type?: StoredSetType
  cluster?: boolean
  drops?: SetDrop[]
  clusters?: SetCluster[]
  /** A timed per-side hold side (Workout.tsx). */
  sec?: number
}

/**
 * A logged set row, live or saved. Reps rows carry `w` and `r`; timed rows `sec` (and maybe `w`);
 * cardio rows `min`/`speed` (and `km`, `incline`, `level`); distance rows `m` and `w`. Every field
 * is optional: the row only carries what was logged (Workout.tsx setField drops cleared keys).
 */
export interface SetRow {
  /** Load in the profile unit (or the exercise's own, lib/ex-unit.ts, while a session shows it). */
  w?: number
  /** Reps. On a per-side row both sides together; on a rest-pause row the total of every burst. */
  r?: number
  /** Seconds of a timed set. */
  sec?: number
  /** Minutes of a cardio set. */
  min?: number
  /** Cardio speed, always km/h (lib/speed.ts). */
  speed?: number
  /** Cardio distance, always km (lib/distance.ts); `speed` follows it. */
  km?: number
  /** Treadmill grade in percent (lib/incline.ts). */
  incline?: number
  /** A machine's level, 1 to 30 (lib/incline.ts). */
  level?: number
  /** Metres of a carry or sled set (mode 'distance'). */
  m?: number
  done?: boolean
  /** When the row was ticked (ms); finish-workout.ts sessionEnd reads it. */
  at?: EpochMs
  rir?: number
  rpe?: number
  /** Taken to failure; written only when on (workout-model.ts toggleFailure). */
  failure?: boolean
  phase?: StoredSetPhase
  /** Legacy warm-up mark, older than `phase`. */
  warmup?: boolean
  /** A warm-up set up by hand, carried by "Your last session" (workout-model.ts markWarmupEdited). */
  edited?: boolean
  /** A generated warm-up rung: percent of the work weight (lib/warmup-ramp.ts). */
  wp?: number
  /** A generated warm-up rung that is the bare bar. */
  wb?: boolean
  type?: StoredSetType
  /** A cluster set: a 'restpause' row whose `clusters` are the mini-sets (workout-model.ts isClusterSet). */
  cluster?: boolean
  drops?: SetDrop[]
  clusters?: SetCluster[]
  /** A per-side row: one entry per limb, with `w`/`r`/`done` above mirrored from them. */
  sides?: { L: SetSide; R: SetSide }
  /** Which side a timed per-side hold row is (an L row and an R row make one set). */
  side?: 'L' | 'R'
  /** A pyramid set planned as "as many reps as you can" (history.ts buildSets). */
  max?: boolean
  /** The row's explicit mode, when it differs from the entry's (rare; workout-model.ts explicitMode). */
  mode?: ExerciseMode
  /** 'manual' once the load was typed by hand; live session only (finish-workout.ts finishedRow). */
  weightOrigin?: 'manual'
  /** A hold's planned seconds put aside while it was displaced; live session only. */
  planSec?: number
  /** This set's own rest in seconds (#609); live session only. */
  restSec?: number
  /** The set's lifting tempo for this session (lib/tempo.ts), e.g. '3-1-1-0'. */
  tempo?: string
  /** A colour tag (lib/set-tags.ts). */
  tag?: SetTag
  /** A note on this set (lib/set-notes.ts). */
  note?: string
  /** Band ids the set was done with (lib/bands.ts). */
  bands?: string[]
  /** A form video of this set, at most one (lib/set-videos.ts). */
  media?: MediaRef[]
}

/**
 * The target an entry is built against: the routine slot it came from plus what the prescription
 * set (session-start.ts planEntry). Saved with the workout as it was at finish.
 */
export interface EntryTarget extends Omit<RoutineSlot, 'id'> {
  /** The exercise id; entries saved by older builds or other writers may lack it. */
  id?: ExerciseId
  /** Per-row reps a policy asked for (undulating, ladders). */
  rowReps?: number[]
  /** Back-off step the work rows were stepped down by (lib/backoff.ts). */
  backoffStep?: number
  /** The undulating day index (progression.ts). */
  dup?: number
}

/** What the routine asked for when the session was built (progression.ts plannedOf). */
export interface PlannedSlot {
  sets?: number
  reps?: number
  repsMin?: number
  repsMax?: number
  sec?: number
  weight?: number
}

/** A coach's or planner's exact rows for this session, when they won (lib/session-targets.ts). */
export interface EntrySessionTarget {
  id?: string
  by?: string
}

/**
 * One exercise of a finished workout (finish-workout.ts buildCompletedWorkout). The app always
 * writes `id` and `sets`; they stay optional because documents from other writers and old
 * backups are read through this type too (readers use `e.sets || []`).
 */
export interface WorkoutEntry {
  id?: ExerciseId
  sets?: SetRow[]
  /** Read by lib/exercises.ts isAssisted before the target's; no writer sets it on an entry. */
  assisted?: boolean
  /** The best work load of the entry, null when there is none. */
  topW?: number | null
  target?: EntryTarget | null
  /** Which routine the entry came from; absent for freestyle. */
  rid?: RoutineId
  /** Kept out of progression; written only when true. */
  noProg?: boolean
  planned?: PlannedSlot
  /** The superset group it was done in. */
  sg?: string
  /** The machine brand, for an exercise kept per gym (lib/gym-split.ts). */
  brand?: string
  /** The custom exercise's name, stored when history is merged into it. */
  n?: string
  /** The exercise's muscles as they were when logged (a custom exercise may change later). */
  muscleSnapshot?: MuscleSnapshot
  /** What was typed about this exercise today, and whether to show it next time. */
  note?: string
  notePin?: boolean
}

/** The muscle facts of an exercise frozen into a logged entry (lib/muscles.ts). */
export interface MuscleSnapshot {
  n?: string
  bp?: string
  tg?: string
  sm?: string[]
  primaries?: string[]
  secondaries?: string[]
  muscleWeights?: Record<string, number>
  mv?: string | number
  custom?: boolean
}

/** One exercise of the session in progress: a WorkoutEntry plus build-time bookkeeping. */
export interface ActiveEntry extends WorkoutEntry {
  /** The prescription the entry was built with (progression.ts nextPrescription), null for freestyle. */
  plan?: Prescription | null
  /** Rows carried over from last time instead of the plan (session-start.ts). */
  carried?: boolean
  /** Added mid-session to a routine's block; the finish summary offers to keep it (#592). */
  addedInSession?: boolean
  sessionTarget?: EntrySessionTarget | null
}

/** A circuit, AMRAP, EMOM or interval run as saved with the workout (lib/circuit.ts runResult). */
export interface CircuitResult {
  sg?: string | null
  mode?: CircuitConfig['mode']
  ids?: (ExerciseId | null | undefined)[]
  rounds?: number
  /** Reps of the round that was not finished (the AMRAP score's tail). */
  extra?: number
  roundTimes?: number[]
  sec?: number
  cfg?: Omit<CircuitConfig, 'roundRest'>
  ended?: 'done' | 'stopped' | (string & {})
  name?: string
  stations?: { id?: ExerciseId; done: number }[]
  /** When the run ended (ms), store/useCircuit.ts. */
  at?: EpochMs
  /** A run/walk level step noted for the routine, taken when the workout is saved (lib/circuit.ts programAdvance). */
  advance?: { rid: RoutineId; sg: string; from: CircuitConfig; to: CircuitConfig }
}

/** The gym a workout was done at (lib/gym-inventory.ts). */
export interface WorkoutGym {
  id: string
  name: string
}

/** Who logged or changed an entry when it was not the user (docs/TRAINERS.md). */
export interface ByMark {
  kind?: 'trainer' | (string & {})
  id?: string
  name?: string
}

/** A finished workout in S.workouts. `d` is its local date; the list is sorted by day and start. */
export interface Workout extends EntryStamps {
  /** Absent (or null) on workouts from before ids; sync then keys it by `d|start`. */
  id?: string | null
  /** Always written by the app; optional for partial documents (lib/workout-date.ts WorkoutTiming). */
  d?: ISODate
  start?: EpochMs
  end?: EpochMs | null
  /** The routines it was started from; [] for freestyle. */
  routineIds?: RoutineId[]
  /** Legacy single routine, mirrored from routineIds[0]. */
  routineId?: RoutineId | null
  name?: string
  /** Body weight that day, in the profile unit. */
  bw?: number | null
  entries?: WorkoutEntry[]
  /** Exercise ids that set a load PR. */
  prs?: ExerciseId[]
  /** Legacy mirror: every entry was kept out of progression. */
  excludeFromProgression?: boolean
  note?: string
  circuits?: CircuitResult[]
  gym?: WorkoutGym
  /** Progress photos and form clips, at most six (lib/workout-media.ts). */
  media?: MediaRef[]
  /** Total volume; written by older writers and API clients, never by the app's finish. */
  vol?: number
  _by?: ByMark
}

/** A pause of the running workout (lib/workout-pause.ts). */
export interface PauseSpanRecord {
  from: EpochMs
  to: EpochMs
}

/** A backfilled ("log a past workout") session's own settings (sheets.tsx beginBackfill). */
export interface BackfillInfo {
  durationMin?: number
  /** The workout this one replaces when saved. */
  replaceId?: string | null
}

/**
 * The session in progress (S.active), or null. Never pushed to the server (the server strips it);
 * each device keeps its own (useStore restoredStateFor). Editing a saved workout opens a copy of it
 * here (lib/session-edit.ts), so every Workout field may be present too.
 */
export interface ActiveSession extends Omit<Workout, 'entries'> {
  entries: ActiveEntry[]
  /** Index of the current exercise (or superset unit) on screen. */
  cur?: number
  /** The name was typed by hand, so adding a routine does not rename it. */
  customName?: boolean
  /** The whole session is kept out of progression (the header menu, lib/session-noprog.ts). */
  noProg?: boolean
  /** The layout for this session, copied from S.workoutView at start. */
  workoutView?: WorkoutView
  collapseCompleted?: boolean
  /** Holds that start by themselves (lib/auto-holds.ts) switched off for this session. */
  autoHoldsOff?: boolean
  /** The card's Auto button (lib/auto-run.ts). */
  autoRun?: boolean
  /** When it was paused (ms), lib/workout-pause.ts; the key is deleted on resume. */
  pausedAt?: EpochMs
  /** Total time paused, for the record. */
  pausedMs?: number
  pauses?: PauseSpanRecord[]
  /** "Log a past workout": no clock, filed at its date (sheets.tsx beginBackfill). */
  backfill?: BackfillInfo | null
  /** The saved workout this session edits (lib/session-edit.ts). */
  editingWorkoutId?: string
  /** The edited workout's note, name and bw as they were, to tell what changed. */
  editBase?: { note?: string; name?: string | null; bw?: number | null }
  /** "Go lighter" from the daily check-in (lib/daily-form.ts). */
  lighter?: DailyFormLighter | null
  /** The tour's sample session (components/Tour.tsx). */
  tour?: boolean
}

/** How the workout screen lays the exercises out (S.workoutView). */
export type WorkoutView = 'cards' | 'list' | 'compact' | 'focus'
/** What "go lighter" changed: 10% off the loads, or one set fewer (lib/daily-form.ts). */
export type DailyFormLighter = 'load' | 'sets'

/** An entry as the app itself writes it: `id` and `sets` always there. Use for values the code built. */
export type BuiltEntry = WorkoutEntry & { id: ExerciseId; sets: SetRow[] }
/** A workout as the app itself writes it (finish-workout.ts): id, day and entries always there. */
export type BuiltWorkout = Workout & { id: string; d: ISODate; entries: BuiltEntry[] }
