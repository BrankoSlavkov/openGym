// Body weight, measurements and the day-level logs beside the workouts: day notes, the daily
// check-in, progress photos, recovery sessions, activities and the check-in reminder.
// Writers: lib/weigh-ins.ts, lib/measurements.ts, lib/day-notes.ts, lib/daily-form.ts,
// lib/day-photos.ts, lib/recovery-sessions.ts, lib/activities.ts, lib/checkin-reminder.ts.
import type { CopyOrigin, EpochMs, HHMM, ISODate, MediaRef, StampedMap } from './common.ts'
import type { DailyFormLighter } from './workout.ts'

/** One weigh-in of a day (lib/weigh-ins.ts). */
export interface WeighIn {
  /** Unique within the day; '0' is the one weigh-in a day from before held. */
  id: string
  /** Local time of day, null when not known. */
  at: HHMM | null
  /** Weight in the profile unit. */
  w: number
  /** When it was last edited (ms). */
  t?: EpochMs
}

/**
 * One day in S.bodyweight, sorted by day. `w` mirrors the day's value the profile's `bwDaily`
 * picks from `ins`, so every reader that only knows `w` agrees. A day from before v1.4.4 has no
 * `ins`: one weigh-in without a time.
 */
export interface BodyweightDay {
  d: ISODate
  w: number
  /** The latest stamp of the day, of its readings and removals. */
  t?: EpochMs
  ins?: WeighIn[]
  /** Readings removed from a day that keeps others: id to when (ms). */
  gone?: Record<string, EpochMs>
}

/** Which reading is the day's value (S.bwDaily). */
export type BodyweightDailyMode = 'first' | 'avg' | 'last'

/** The built-in measurement keys (lib/measurements.ts MEASUREMENT_FIELDS). */
export type MeasurementKey =
  | 'neck'
  | 'shoulders'
  | 'chest'
  | 'waist'
  | 'hips'
  | 'abdomen'
  | 'upperArmLeft'
  | 'upperArmRight'
  | 'forearmLeft'
  | 'forearmRight'
  | 'wristLeft'
  | 'wristRight'
  | 'thighLeft'
  | 'thighRight'
  | 'calfLeft'
  | 'calfRight'
  | 'ankleLeft'
  | 'ankleRight'
  | 'bodyFat'
  | 'bpSys'
  | 'bpDia'
  | 'pulse'

/** The display unit a custom measurement may pick; 'none' is a score or a count. */
export type CustomMeasurementUnit = 'cm' | 'in' | '%' | 'kg' | 'lb' | 'none'

/** A custom field's reading inside a check-in. The unit travels with it for backups without definitions. */
export interface MeasurementOther {
  id: string
  name: string
  /** Canonical: cm, kg (to 0.001), percent or a plain number; null when not taken. */
  value: number | null
  unit?: CustomMeasurementUnit
}

/**
 * One check-in in S.measurements, one per day (lib/measurements.ts normalizeMeasurementEntry).
 * Lengths in cm, body fat in %, blood pressure in mmHg, pulse in bpm; null when not taken.
 */
export type MeasurementEntry = { d: ISODate; t: EpochMs; note?: string; other?: MeasurementOther[] } & {
  [K in MeasurementKey]?: number | null
}

/** A custom measurement field (S.customMeasurements). */
export interface CustomMeasurement {
  origin?: CopyOrigin
  id: string
  name: string
  enabled?: boolean
  unit?: CustomMeasurementUnit
}

/** The tags a day-off note can carry (lib/day-notes.ts DAY_NOTE_TAGS). */
export type DayNoteTag = 'sick' | 'travel' | 'rest' | 'injured'
/** S.dayNotes[iso]: a note on a day you did not train; it excuses the day from the nudge. */
export interface DayNote {
  tag?: DayNoteTag | null
  text?: string
}

/** S.dayForm[iso]: the daily check-in, each answer 1 to 5 (lib/daily-form.ts). */
export interface DayForm {
  sleep?: number | null
  energy?: number | null
  sore?: number | null
  stress?: number | null
  lighter?: DailyFormLighter | null
}

/** S.dayPhotos[hash]: a progress photo filed under a day without a workout (lib/day-photos.ts). */
export interface DayPhoto {
  d: ISODate
  m: MediaRef
}

/** The kinds of recovery session (lib/recovery-sessions.ts RECOVERY_KINDS). */
export type RecoveryKind = 'sauna' | 'cold' | 'massage' | 'stretch' | 'walk' | 'other'
/** S.recoverySessions[id]: a sauna, an ice bath, a stretch... */
export interface RecoverySession {
  d: ISODate
  kind: RecoveryKind
  min: number
  note?: string
}

/** The sports an activity can be (lib/activities.ts SPORTS). */
export type Sport =
  | 'walk'
  | 'run'
  | 'ride'
  | 'swim'
  | 'hike'
  | 'row'
  | 'ski'
  | 'football'
  | 'racket'
  | 'ball'
  | 'climb'
  | 'fight'
  | 'yoga'
  | 'dance'
  | 'other'

/**
 * S.activities[id]: sport that is not a gym workout, typed in by hand (lib/activities.ts). Older
 * documents may carry a `src` from removed features; lib/activities.ts drops it on read.
 */
export interface Activity {
  d: ISODate
  sport: Sport
  min: number
  km?: number
  /** When it started (ms). */
  at?: EpochMs
  title?: string
  note?: string
}

/** A check-in reminder item: due every `every` days since `since` (lib/checkin-reminder.ts). */
export interface CheckinReminderItem {
  every: number
  since?: ISODate
}
/**
 * S.checkinReminder. Item keys: 'weight', 'photos', a measurement key, 'other:<id>' or 'pair:bp'.
 */
export interface CheckinReminder {
  on?: boolean
  time?: HHMM
  tz?: string | null
  items?: Record<string, CheckinReminderItem>
}

/** The stamped day-level maps, as stored. */
export type DayNotes = StampedMap<DayNote>
export type DayForms = StampedMap<DayForm>
export type DayPhotos = StampedMap<DayPhoto>
export type RecoverySessions = StampedMap<RecoverySession>
export type Activities = StampedMap<Activity>

/**
 * S.rateGoal: the weekly-rate corridor on the body-weight card (lib/bodyweight.ts rateCorridor).
 * `lo`/`hi` are sizes, never signed; `by` '%' of body weight or 'w' in the profile unit.
 */
export interface RateGoal {
  dir: 'lose' | 'gain' | 'hold'
  by?: '%' | 'w'
  lo?: number
  hi?: number
}
