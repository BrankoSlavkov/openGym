// Small building blocks shared by every persisted shape (domain.ts re-exports them).
// Type-only: nothing in packages/shared/src/domain* exists at run time.

/** A local calendar day, 'YYYY-MM-DD' (lib/format.ts todayISO, isoOf). */
export type ISODate = string
/** A local time of day, 'HH:MM' (the reminder, a weigh-in's `at`). */
export type HHMM = string
/** A moment in milliseconds since the epoch (Date.now()). */
export type EpochMs = number
/** A calendar week by its first day under the profile's week start (lib/format.ts weekKey). */
export type WeekKey = string
/** An exercise id: a catalogue id ('0025'), or 'c…' for one of the user's own. */
export type ExerciseId = string
/** A routine id (Routine.id). */
export type RoutineId = string

/** The profile's weight unit. Every stored weight is in it (lib/units.ts converts on a switch). */
export type WeightUnit = 'kg' | 'lb'
/** How lengths are shown (S.measureUnit); readings are always stored in cm. */
export type LengthUnit = 'cm' | 'in'
/** How cardio speed is shown (S.speedUnit); speeds are always stored in km/h. */
export type SpeedUnit = 'kmh' | 'mph'

/** Provenance recorded when a profile takes a copy from the community library or a trainer. */
export interface CopyOrigin {
  kind: 'library' | 'trainer'
  id: string
  by?: string
  at?: EpochMs
  sourceId?: string
  version?: number
  server?: string
}

/** Per field of an entry, when it was last changed (sync-merge.ts stampEntry / mergeEntry). */
export type FieldStamps = Record<string, EpochMs>
/**
 * Per field, what an Undo put back: `[base, del, at]` (sync-merge.ts undoOf). In an entry's `_u`
 * per field, in the document's `undone` per setting or plan day. Pending (`[base, del]`, no `at`)
 * from the Undo itself until the next change's stamp completes it (settleMarks).
 */
export type UndoMark = [base: number, del: number, at?: number]
export type UndoMarks = Record<string, UndoMark>

/**
 * The bookkeeping an entry merged field by field carries (workouts, routines, customEx,
 * equipProfiles, gymCards): `_ts` when it was last edited, `_f` per-field stamps, `_u` undo marks.
 */
export interface EntryStamps {
  _ts?: EpochMs
  _f?: FieldStamps
  _u?: UndoMarks
}

/** `T` plus the edit time every entry of a stamped map carries (sync-merge.ts STAMPED_MAPS). */
export type Stamped<T> = T & { _ts?: EpochMs }

/**
 * One key of a stamped map. A removal is a stamped empty entry (`{ _ts }`), never a deleted key,
 * so readers must expect the fields of `T` to be missing (lib/day-notes.ts and friends).
 */
export type StampedSlot<T> = Stamped<Partial<T>>
/** A map whose every entry carries its own `_ts` and merges per key (mergeStampedMap). */
export type StampedMap<T> = Record<string, StampedSlot<T>>

/** The file types the server keeps (lib/media-refs.ts MEDIA_MIMES). */
export type MediaMime =
  | 'image/webp'
  | 'image/jpeg'
  | 'image/png'
  | 'image/gif'
  | 'video/mp4'
  | 'video/quicktime'
  | 'video/webm'
  | 'audio/wav'

/**
 * What the state knows of an uploaded file (api/openapi/schemas.ts MediaRef, lib/media-refs.ts).
 * The bytes are behind GET /api/media/{hash}.
 */
export interface MediaRef {
  /** 'gif' is animated; 'audio' is a sound of the user's own (S.sounds). */
  kind: 'image' | 'gif' | 'video' | 'audio'
  /** SHA-256 of the stored file, 64 hex characters. */
  hash: string
  mime: MediaMime
  size: number
  width: number
  height: number
  /** Seconds, videos and animated GIFs only. */
  dur?: number
  /** Videos only. */
  codec?: 'avc1' | 'hvc1' | 'av01' | 'vp09' | 'vp8' | 'vp9' | 'other'
  /** A still of at most 480 px. */
  poster?: { hash?: string; mime?: string; size?: number; width?: number; height?: number }
  /** When it was attached. */
  at: EpochMs
  /** A set's video kept on this device only, never uploaded (lib/set-videos.ts). */
  local?: boolean
}
