// The sync bookkeeping a profile document carries (frontend lib/sync-merge.ts and its server copy
// api/sync-stamps.ts). Clients write `_ts`, `deleted`, `edited`, `undone`, `resetAt`, `resetIds`
// and `unitSet`; the server sets `_rev`, `_wid` and `_wids`.
import type { EpochMs, UndoMarks } from './common.ts'

/**
 * S.deleted: per list (workouts, routines, customEx, bodyweight, measurements, gymCards,
 * equipProfiles, favEx), entry key to when it was removed. A negative stamp is an add-back.
 */
export type DeletedStamps = Record<string, Record<string, EpochMs>>

/**
 * S.edited: when each setting and plan day was last changed ({ queue: ms, 'week.3': ms, ... };
 * per-key fields as 'field.key', the routine order as 'routineOrder').
 */
export type EditedStamps = Record<string, EpochMs>

/** S.undone: what an Undo put back, per setting or plan day (sync-merge.ts markUndone). */
export type UndoneMarks = UndoMarks

/** S.resetIds: per field, the keys of every entry "Reset everything" wiped (sync-merge.ts resetIdsOf). */
export type ResetIds = Record<string, string[]>

/** The sync fields of the document, all optional. */
export interface SyncFields {
  /** Client-set last-write time (ms). */
  _ts?: EpochMs
  /** Server revision, new on every accepted PUT. */
  _rev?: number
  /** Server id of this write, and those it descends from (oldest first). */
  _wid?: string
  _wids?: string[]
  deleted?: DeletedStamps
  edited?: EditedStamps
  undone?: UndoneMarks
  /** When "Reset everything" ran; only ever moves forward. */
  resetAt?: EpochMs
  resetIds?: ResetIds
  /** The server's own notes on a PUT (api/sync-stamps.ts); never a client's, dropped by the merge. */
  _unstamped?: unknown
  _prior?: unknown
}
