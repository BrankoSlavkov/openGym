// What the trainer dashboard and the member's Trainer & gym page read from the server
// (api/trainers/routes.ts, dashboard-routes.ts, projections.ts). The generated client types these
// answers as loose records, so each one is read here, once, as the shape the server sends: the
// trust boundary of these screens. Nothing here is stored; member data stays in component state.
import type { ChangeSummary, CustomExerciseName, MemberFlag } from '../lib/trainer-api.ts'

/** Someone on the server, by id and name. */
export type Person = { id: string; name: string }
/** A gym as a member row or a code names it. */
export type GymRef = { id: string; name: string }
/** What a trainer or lead may do per category: { workouts: 'view', ... }. */
export type Levels = Record<string, string>
/** Who made a change in the member's data (projections.ts byOf). */
export type ByTrainer = { kind: 'trainer'; id: string; name: string; at: number }

/** This week as the summary counts it. */
export type WeekCount = { done: number; planned: number }

/** One member's row summary (projections.ts MemberSummary). */
export type MemberSummary = {
  shares?: string[]
  flags?: MemberFlag[]
  lastWorkout?: string | null
  streak?: number
  week?: WeekCount
  perWeek?: number
  idleDays?: number | null
  unit?: 'lb' | 'kg'
}

/** A row of GET /api/trainer/members. */
export type TrainerMemberRow = {
  grantId: string
  member: Person
  gym: GymRef | null
  levels: Levels
  paused?: unknown
  since?: number
  summary?: MemberSummary
  exNames?: CustomExerciseName[]
}
/** GET /api/trainer/members. */
export type TrainerMembersList = {
  today?: string
  members: TrainerMemberRow[]
  requests?: number
  leads?: GymRef[]
}

/** A connection request waiting for the trainer (GET /api/trainer). */
export type TrainerRequest = { id: string; member: Person; gym: GymRef | null; scopes?: Record<string, string> }
/** GET /api/trainer: where this trainer may invite, and who asked to connect. */
export type TrainerOverview = {
  canInviteFree?: boolean
  gyms?: (GymRef & { disabled?: boolean })[]
  requests?: TrainerRequest[]
}

/** A code just made (POST /api/trainer/codes, /api/gym/code): shown once. */
export type CodeMade = { id?: string; code: string; link: string; expires: number; maxUses: number }

/** One member of a gym, as its lead sees them (GET /api/gym). */
export type GymMemberRow = {
  member: Person
  since?: number
  sharesWithLead: boolean
  levels?: Levels
  trainers: Person[]
  summary?: MemberSummary
}
/** GET /api/gym. */
export type GymOverview = {
  gym: GymRef & { contact?: string }
  today?: string
  trainers: (Person & { members: number })[]
  members: GymMemberRow[]
}

/** One set of a projected workout (projections.ts cleanSet). */
export type ProjectedSide = { w?: unknown; r?: unknown; done?: boolean }
export type ProjectedSet = {
  w?: number | string
  r?: number | string
  done?: boolean
  phase?: string
  warmup?: boolean
  sides?: Partial<Record<'L' | 'R', ProjectedSide>>
}
/** One exercise of a projected workout. */
export type ProjectedEntry = { id: string | number; sets: ProjectedSet[]; note?: string }
/** A workout as the projection shows it (projections.ts cleanWorkout). */
export type ProjectedWorkout = {
  id: string
  d: string
  name?: string
  entries: ProjectedEntry[]
  prs?: string[]
  volume?: number
  sets?: number
  mins?: number
  note?: string
  _by?: ByTrainer
  _edit?: ByTrainer
}
/** A routine as the projection shows it (cleanRoutine: the member's own, less its media). */
export type ProjectedRoutine = {
  id: string
  name?: string
  ex: { id: string | number }[]
  _by?: ByTrainer
  origin?: { kind?: string }
}
/** A weigh-in. */
export type ProjectedWeighIn = { d: string; w: number; _by?: ByTrainer }
/** A body check-in: its date and a number per field. */
export type ProjectedCheckIn = { d: string; [field: string]: unknown }

/** A trainer's comment on a workout. */
export type TrainerComment = { id: string; workoutId?: string; text?: string; at?: number; seen?: boolean }
/** A suggestion the trainer sent, and where it stands. */
export type TrainerSuggestion = { id: string; at: number; status?: string; summary?: ChangeSummary[] }
/** A change the trainer made directly. */
export type TrainerChange = { id: string; at: number; summary?: ChangeSummary[]; undoneAt?: number | null }
/** A grant between the viewer and the member. */
export type MemberGrant = { id: string; kind: string; gym?: GymRef | null; since?: number; paused?: unknown }

/**
 * One member's projection (GET /api/trainer/member, or the member's own preview
 * GET /api/sharing/preview): only the categories they shared are there at all.
 */
export type MemberDetail = {
  member?: Person
  today?: string
  shared?: string[]
  unit?: 'lb' | 'kg'
  levels?: Levels
  grants?: MemberGrant[]
  metrics?: MemberSummary & {
    stats?: {
      weeks?: { week: string; sessions: number; volume?: number }[]
      lifts?: { id: string | number; e1rm: number; before: number | null }[]
    }
  }
  workouts?: { list: ProjectedWorkout[]; next: string | null }
  plans?: {
    routines: ProjectedRoutine[]
    week?: Record<string, string | string[] | null | undefined>
    queue?: unknown
    weekStart?: number
  }
  bodyweight?: { entries: ProjectedWeighIn[]; targetW?: number }
  measurements?: { entries: ProjectedCheckIn[] }
  notes?: { days: Record<string, { tag?: string; text?: string }> }
  photos?: { count: number; last?: string | null; items?: { hash: string; d: string }[] }
  customEx?: CustomExerciseName[]
  comments?: TrainerComment[]
  suggestions?: TrainerSuggestion[]
  changes?: TrainerChange[]
}

/** What a sheet of ops came back with (POST /api/trainer/ops). */
export type OpsResult = { applied?: number; suggested?: number; refused?: number }
/** What an assignment came back with (POST /api/trainer/assign). */
export type AssignResult = { applied?: number; suggested?: number; skipped?: number }

/* ---------- the member's side (Settings → Trainer & gym) ---------- */

/** The consent text a connection is made under. */
export type Consent = { v: number; hash: string; text?: string }
/** A gym as the member sees it: who is responsible, and its leads. */
export type MemberGym = GymRef & { contact?: string; leads?: string[] }
/** One of the member's connections (GET /api/sharing). */
export type Connection = {
  id: string
  status: string
  paused?: unknown
  since: number
  trainer: { id?: string; name?: string }
  gym?: MemberGym | null
  scopes: Record<string, string>
  lead?: { id: string; scopes: Record<string, string> } | null
}
/** GET /api/sharing. */
export type SharingOverview = {
  leadMode?: string
  consent?: Consent | null
  connections: Connection[]
  gyms: MemberGym[]
}
/** What a code turns out to be (POST /api/sharing/code). */
export type CodePreview = {
  kind?: string
  trainer: { name?: string }
  gym?: MemberGym | null
  leadMode?: string
  defaults?: Record<string, string>
  leadDefaults?: Record<string, string> | null
  consent: Consent
  member?: boolean
}
/** One item of the member's inbox. */
export type InboxItem = {
  id: string
  kind: string
  status?: string
  at: number
  from?: { name?: string } | null
  summary?: ChangeSummary[]
  message?: string
  names?: string[]
  expires?: number
  seen?: boolean
  notice?: string
  workout?: { name?: string } | null
  about?: string
  text?: string
}
/** A change a trainer made, with whether it can still be undone. */
export type UndoItem = {
  id: string
  at: number
  by?: { name?: string } | null
  summary?: ChangeSummary[]
  accepted?: boolean
  canUndo?: boolean
  undoneAt?: number | null
}
/** GET /api/sharing/inbox. */
export type Inbox = { items?: InboxItem[]; undo?: UndoItem[]; unseen?: number }
/** One line of the sharing log. */
export type SharingLogRow = {
  id: string
  at: number
  last?: number
  n?: number
  ev?: string
  actor?: { kind?: string; name?: string }
  peer?: { kind?: string; name?: string }
  cat?: string
}

// The server's answers, read as the shapes above (the generated client types them as loose records).
type Loose = { [key: string]: unknown }
export const readMembers = (r: Loose) => r as TrainerMembersList
export const readOverview = (r: Loose) => r as TrainerOverview
export const readCode = (r: Loose) => r as CodeMade
export const readGym = (r: Loose) => r as GymOverview
export const readMember = (r: Loose) => r as MemberDetail
export const readOps = (r: Loose) => r as OpsResult
export const readAssign = (r: Loose) => r as AssignResult
export const readSharing = (r: Loose) => r as SharingOverview
export const readCodePreview = (r: Loose) => r as CodePreview
export const readInbox = (r: Loose) => r as Inbox
export const readLog = (r: Loose) => (Array.isArray(r.log) ? (r.log as SharingLogRow[]) : [])
