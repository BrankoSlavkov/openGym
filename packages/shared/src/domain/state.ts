// The profile document: store/useStore.ts `S`, `state-<uid>.json` on the server, a JSON backup.
// Defaults: useStore.ts DEF (an older copy is overlaid onto it on every load), freshState for a
// new profile. Every field is optional because old backups, other devices and API clients write
// older or partial shapes; readers fall back the way DEF says.
import type { ExerciseId, ISODate, LengthUnit, SpeedUnit, StampedMap, WeightUnit } from './common.ts'
import type {
  Activity,
  BodyweightDailyMode,
  BodyweightDay,
  CheckinReminder,
  CustomMeasurement,
  DayForm,
  DayNote,
  DayPhoto,
  MeasurementEntry,
  MeasurementKey,
  RateGoal,
  RecoverySession,
} from './body.ts'
import type { CoachNamespace } from './coach.ts'
import type {
  BalanceOverride,
  Band,
  CustomExercise,
  DbLoadChoice,
  ExerciseGymSplit,
  ExerciseMediaChoice,
  ExerciseMergeRecord,
  ExerciseWeight,
  ExUnitChoice,
  Ladder,
  LoadKindChoice,
  NewExDefaultsSetting,
  StackWeights,
} from './exercise.ts'
import type { BarDefaults, BenchSetting, DumbbellInventory, EquipProfile, GymNote, PlateInventory } from './gym.ts'
import type { Programme, ProgrammeRun, ProgressionPolicy, Queue, Rotation, Routine, ScheduleMode, SessionTarget } from './routine.ts'
import type {
  Avatar,
  CardioBy,
  CardioGoal,
  ChallengeMonth,
  CueLines,
  CueStyle,
  DayPlan,
  DeloadCycle,
  EffortScale,
  HintsSeen,
  MuscleTargetRange,
  Reminder,
  RestSoundByKind,
  SoundId,
  StreakIcon,
  StreakRuleSetting,
  StreakSeen,
  UnitSet,
  UserSound,
  WeekPlan,
  WeightSteps,
  WorkoutControlsSetting,
  WrappedSeen,
} from './settings.ts'
import type { SyncFields } from './sync.ts'
import type { ActiveSession, Workout, WorkoutView } from './workout.ts'

/** A saved journal filter (S.journalFolders; lib/journal.ts normFilter). */
export interface JournalFolder {
  name: string
  filter: {
    kinds?: string[]
    exId?: ExerciseId
    from?: ISODate
    to?: ISODate
    q?: string
    media?: true
  }
}

/** An entry of the legacy `gymCards` list: merged by id like the other entries, nothing else reads it. */
export interface GymCard {
  id: string
  _ts?: number
}

/**
 * The profile document. Unknown keys are kept as they are (an older or newer app, the server's own
 * notes), hence the index signature; every field this app reads is named below.
 */
export interface AppState extends SyncFields {
  // ---- units and display
  unit?: WeightUnit
  /** Lengths unit; null follows the weight unit (lb shows in). */
  measureUnit?: LengthUnit | null
  /** null follows the weight unit (lb shows mph). */
  speedUnit?: SpeedUnit | null
  unitSet?: UnitSet
  /** Decimals on displayed weights (1 or 2). */
  wdec?: number
  wstep?: WeightSteps
  /** First day of the week as a getDay() index: 1 Monday, 0 Sunday. */
  weekStart?: number
  theme?: 'dark' | 'light' | 'system'
  /** An accent name (lib/accent.ts), or 'custom' with accentCustom. */
  accent?: string
  /** '#rrggbb'. */
  accentCustom?: string
  icons?: 'emoji' | 'opengym'
  /** Which body figure the muscle maps draw. */
  body?: 'male' | 'female'
  /** Which figure exercise pictures show; absent follows `body`. */
  exFigure?: 'male' | 'female'
  gifSize?: 'full' | 'mini' | 'off'
  heatmapMetric?: 'time' | 'vol'
  exerciseView?: 'list' | 'cards'
  workoutView?: WorkoutView
  collapseCompleted?: boolean
  wc?: WorkoutControlsSetting
  /** Settings → Modules: feature areas switched off (a missing key is on), lib/modules.ts. Synced per key. */
  modules?: Record<string, boolean>
  hints?: HintsSeen
  shareMap?: boolean
  /** Parts of the share card switched off (lib/share-card.ts SHARE_ELEMENTS). */
  shareHide?: string[]
  connStatus?: boolean
  connLocal?: boolean
  avatar?: Avatar | null
  flameIcon?: StreakIcon | null
  freezeIcon?: StreakIcon | null
  /** Pinned profile badges (lib/levels.ts). */
  profileBadges?: string[]

  // ---- timers, sounds and the workout screen
  /** Default rest (s). */
  restSec?: number
  restPauseSec?: number
  /** Rest after a warm-up (s); 0 is no timer, absent follows restSec rules (lib/supersetFlow.ts). */
  warmupRestSec?: number
  /** Rest before the next exercise (s). */
  nextRestSec?: number
  sound?: boolean
  soundOnSilent?: boolean
  vibrate?: boolean
  timerFlash?: boolean
  timedSetOvertime?: boolean
  keepAwake?: boolean
  classicChime?: boolean
  restSound?: SoundId
  holdSound?: SoundId
  restSoundByKind?: RestSoundByKind
  sounds?: UserSound[]
  recordSound?: boolean
  spokenCues?: boolean
  cueStyle?: CueStyle
  cueLines?: CueLines
  speechRate?: 'slow' | 'normal' | 'fast'
  /** The exact speech rate, 0.5 to 2. */
  speechRateN?: number
  speechPitch?: number
  tempoSound?: boolean
  tempoVibrate?: boolean
  /** Holds start by themselves (lib/auto-holds.ts). */
  autoHolds?: boolean
  autoNextExercise?: boolean
  skipCompleted?: boolean
  previewStart?: boolean
  /** Start opens the routine picker ('ask') or today's plan. */
  startPick?: 'ask' | 'today'
  effort?: EffortScale | null
  /** Legacy switch replaced by `effort`. */
  showRir?: boolean
  logRef?: 'last' | 'best'
  setTrend?: boolean
  liveRecords?: boolean
  recordHints?: boolean
  formVideoLocal?: boolean

  // ---- training rules
  startFrom?: 'plan' | 'last'
  warmupAuto?: 'off' | 'compounds' | 'all'
  lastFrom?: 'routine' | 'any'
  progDefault?: ProgressionPolicy
  /** lib/onerm.ts FormulaChoice; an unknown one reads as the default. */
  oneRmFormula?: string
  volumeWarmups?: boolean
  volumeBodyweight?: boolean
  deloadCycle?: DeloadCycle | null
  newExDefaults?: NewExDefaultsSetting
  ladders?: Ladder[]

  // ---- plan and schedule
  routines?: Routine[]
  week?: WeekPlan
  dayPlan?: DayPlan
  /** Weekdays whose routines stay separate sessions (lib/day-sessions.ts). */
  weekApart?: Record<string, boolean>
  queue?: Queue | null
  rotation?: Rotation | null
  scheduleMode?: ScheduleMode | null
  programmes?: Record<string, Programme>
  programme?: ProgrammeRun | null
  sessionTargets?: StampedMap<SessionTarget>
  /** Workouts a week (1 to 7); null follows the plan. */
  weekTarget?: number | null
  reminder?: Reminder
  checkinReminder?: CheckinReminder

  // ---- history
  workouts?: Workout[]
  active?: ActiveSession | null
  exWeights?: Record<ExerciseId, ExerciseWeight>

  // ---- exercises and their settings
  customEx?: CustomExercise[]
  favEx?: ExerciseId[]
  /** Standing per-exercise notes ("seat 4"). */
  exNotes?: Record<ExerciseId, string>
  /** Other names an exercise is found by (lib/exercise-aliases.ts). */
  exAliases?: Record<ExerciseId, string[]>
  /** The other name an exercise is shown by; null is a cleared pick (it merges as a deletion). */
  exShownName?: Record<ExerciseId, string | null>
  exMerged?: StampedMap<ExerciseMergeRecord>
  exGym?: StampedMap<ExerciseGymSplit>
  exMedia?: StampedMap<ExerciseMediaChoice>
  exUnit?: StampedMap<ExUnitChoice>
  loadKind?: StampedMap<LoadKindChoice>
  dbLoad?: StampedMap<DbLoadChoice>
  stackWeights?: StampedMap<StackWeights>
  /** Per-exercise bar weight in the profile unit (lib/bar.ts). */
  barWeights?: Record<ExerciseId, number>
  /** Which exercises use bands, when the lifter said (lib/bands.ts). Synced per key. */
  bandEx?: Record<ExerciseId, boolean>
  cardioBy?: Record<ExerciseId, CardioBy>
  bands?: Band[]
  balanceTemplate?: string
  balanceOverrides?: StampedMap<BalanceOverride>

  // ---- equipment and gyms
  equipProfiles?: EquipProfile[]
  activeEquipId?: string | null
  equipFilterOn?: boolean
  /** The profile the top-level inventories belong to (lib/gym-inventory.ts). */
  invGym?: string | null
  plates?: PlateInventory
  dumbbells?: DumbbellInventory
  barDefaults?: BarDefaults
  bench?: BenchSetting
  gymNotes?: StampedMap<GymNote>
  gymCards?: GymCard[]

  // ---- body
  bodyweight?: BodyweightDay[]
  bwDaily?: BodyweightDailyMode
  targetW?: number | null
  rateGoal?: RateGoal | null
  showWeightCard?: boolean
  weighIn?: boolean
  measurements?: MeasurementEntry[]
  /** Built-in measurement keys shown; null is the default set. */
  measurementEnabled?: MeasurementKey[] | null
  customMeasurements?: CustomMeasurement[]
  heightCm?: number
  birthYear?: number
  sex?: 'female' | 'male'
  dailyForm?: boolean
  dayForm?: StampedMap<DayForm>
  dayNotes?: StampedMap<DayNote>
  dayPhotos?: StampedMap<DayPhoto>
  recoverySessions?: StampedMap<RecoverySession>
  activities?: StampedMap<Activity>
  /** Activities count for the week streak; recovery sessions too. */
  activityStreak?: boolean
  recoveryStreak?: boolean
  /** Activities load muscles in the recovery model unless false. */
  activityRecovery?: boolean
  recoveryHint?: boolean
  /** The day the recovery card was put away. */
  recoveryHintDay?: ISODate | null
  muscleTargets?: Record<string, MuscleTargetRange>
  homeMuscleSets?: boolean
  /** The old single "any cardio, minutes" weekly goal, kept beside cardioGoals. */
  cardioGoal?: number
  cardioGoals?: CardioGoal[]

  // ---- motivation
  streakRule?: StreakRuleSetting
  streakRuleAsk?: boolean
  /** Missed weeks a year a sick or travel note may carry the streak through; absent is 4. */
  streakExcuse?: number
  streakSeen?: StreakSeen
  streakHelpSeen?: boolean
  challenges?: Record<string, ChallengeMonth>
  monthlyChallenges?: boolean
  challengesFold?: boolean
  recap?: boolean
  /** The recap card put away for good, by its key. */
  recapSeen?: string | null
  wrapped?: WrappedSeen
  wrappedNotify?: boolean
  wrappedBody?: boolean
  /** The leftover offer answered, by the workout's key (lib/leftovers.ts). */
  leftoverSeen?: string
  journalFolders?: StampedMap<JournalFolder>

  // ---- the AI Coach
  coach?: CoachNamespace

  [key: string]: unknown
}
