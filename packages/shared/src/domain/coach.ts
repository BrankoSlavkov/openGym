// The AI Coach's namespace in the profile document (S.coach), written by lib/coach.ts and the
// Coach screens, merged by sync-merge.ts mergeCoach, read by api/coach/core (payload, due).
import type { EpochMs, RoutineId } from './common.ts'
import type { Programme, Queue, Rotation, Routine } from './routine.ts'

/** The intake's answers (views/CoachIntake.tsx; api/coach/core/payload.ts cleanProfile). */
export interface CoachProfile {
  goal?: string | null
  experience?: string | null
  daysPerWeek?: number
  /** Weekdays, 0 = Sunday. */
  preferredDays?: number[]
  sessionMin?: number
  equipment?: string[]
  limitations?: string
  likes?: string
  dislikes?: string
  notes?: string
}

/** The intake's yes to the Coach as an idea (views/CoachIntake.tsx). */
export interface CoachConsent {
  /** ISO timestamp. */
  agreedAt?: string
  /** lib/coach.ts CONSENT_VERSION it agreed to; an older one asks again. */
  version?: number
}

/** When the server runs a scheduled review (api/coach/core/due.ts). */
export type CoachCadence = 'off' | { everyWorkouts?: number; weekly?: { day?: number; time?: string } }

/** One line of the conversation (lib/coach.ts appendChat). */
export interface CoachChatLine {
  id: string
  at: EpochMs
  role: 'user' | 'coach'
  /** user: 'intake', 'text'; coach: 'text', 'applied', 'dismissed', 'reverted', 'error', 'nochange', 'debrief'. */
  kind: string
  text?: string
  /** The log entry or proposal the line is about. */
  ref?: string
  /** The job an answer came from, so it is written once. */
  pid?: string
  /** What an answer offered to do, and the pages it read (components/CoachActions.tsx). */
  actions?: unknown[]
  sources?: unknown[]
}

/**
 * One entry of the Coach's log (lib/coach.ts appendLog): a review, a created plan, a revert...
 * What else it holds depends on the kind (decisions, a light bundle, the evidence), so the rest
 * stays open.
 */
export interface CoachLogEntry {
  id: string
  kind?: string
  at?: EpochMs
  proposalId?: string | null
  summary?: string
  /** The snapshot an Undo used (sync-merge.ts snapshotKey). */
  snap?: string | null
  [key: string]: unknown
}

/** The plan as it was before an applied change-set, the unit of revert (lib/coach.ts pushSnapshot). */
export interface CoachSnapshot {
  id?: string
  at: EpochMs
  proposalId: string | null
  label: string
  routines: Routine[]
  week: Record<string, RoutineId | RoutineId[]>
  dayPlanRestore?: Record<string, string | string[]>
  rotationRestore?: { rotation: Rotation | null; queue: Queue | null }
  programmeRestore?: { id: string; prev?: Programme | null }
}

/** S.coach. */
export interface CoachNamespace {
  consent?: CoachConsent | null
  profile?: CoachProfile | null
  cadence?: CoachCadence | null
  lastReview?: { at?: EpochMs } | null
  log?: CoachLogEntry[]
  snapshots?: CoachSnapshot[]
  chat?: CoachChatLine[]
  /** How long the last few jobs took (ms). */
  timings?: number[]
  /** Per data category, whether the Coach may read it (components/CoachSees.tsx). */
  share?: Record<string, boolean>
  /** Whether the Coach may search the web. */
  web?: boolean
}
