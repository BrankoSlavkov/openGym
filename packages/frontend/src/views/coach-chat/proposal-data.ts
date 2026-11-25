// The Coach's proposals and log entries as the chat reads them (moved out of views/CoachChat.tsx).
import { EXIDX, isCustomEx } from '../../lib/exercises.ts'
import type { CoachLiveStatus } from '../../lib/coach-api.ts'
import type { DateWindow } from '../../lib/coach-insights.ts'
import type { BundleSlot, CoachProposalLike, PlanBundle, ReviewChange } from '../../lib/coach.ts'
import type { CoachLogEntry, CoachProfile, EntryTarget } from '../../lib/domain-types.ts'
import type { AdaptChange } from '../../lib/coach-adapt.ts'
import type { DemoCohort } from '../../lib/coach-demo.ts'
import type { CoachCohort } from '../../generated/models/index.ts'

// The Coach names exercises in English, title-cased by its CSS: your own keep the casing you typed.
export const typed = (id: string | null | undefined) => (id && isCustomEx(EXIDX[id]) ? ' nocap' : '')

// The waiting proposal arrives as the server (or the demo) wrote it. The cards read it as
// CoachProposalLike; anything malformed is carried over as an empty type or routine, which
// validateProposal (lib/coach.ts) still refuses, exactly as it refused the original.
export const isObject = (v: unknown): v is object => !!v && typeof v === 'object'
export const reviewChangesOf = (changes: unknown): ReviewChange[] | undefined =>
  Array.isArray(changes)
    ? changes.map((c: unknown) => {
        const o = isObject(c) ? c : {}
        return {
          ...o,
          id: 'id' in o && typeof o.id === 'string' ? o.id : '',
          type: 'type' in o && typeof o.type === 'string' ? o.type : '',
        }
      })
    : undefined
export const bundleOf = (b: unknown): PlanBundle | undefined => {
  if (!b) return undefined
  if (!isObject(b)) return { routines: [] }
  const list = 'routines' in b && Array.isArray(b.routines) ? b.routines : []
  const routines = list.map((r: unknown) => {
    const o = isObject(r) ? r : {}
    return { ...o, ex: 'ex' in o && Array.isArray(o.ex) ? o.ex : [] }
  })
  return { ...b, routines }
}
// A plan slot's numbers as exLine reads them: the bundle slot carries the same fields as a
// routine slot, plus the Coach's own words, which are left out.
export const slotCfgOf = (e: BundleSlot): EntryTarget => {
  const { why: _why, note: _note, subs: _subs, name: _name, ...cfg } = e
  return cfg
}
// The exercise an add or swap suggestion names (its `after.id`), when the library knows it.
export const exOfAfter = (c: ReviewChange) => {
  const a = c.after
  return isObject(a) && 'id' in a && typeof a.id === 'string' ? EXIDX[a.id] : undefined
}
// Which session a debrief read: its id, name and day, as far as the proposal says.
export const debriefWorkoutOf = (w: unknown): { id?: string; name?: string; d?: string } => {
  const o = isObject(w) ? w : {}
  const text = (k: string) => {
    const v = k in o ? Object.getOwnPropertyDescriptor(o, k)?.value : undefined
    return typeof v === 'string' ? v : undefined
  }
  return { id: text('id'), name: text('name'), d: text('d') }
}
// ---- the Coach's log, read back (S.coach.log entries are stored JSON, typed loosely) ----
export const fieldOf = (o: object, k: string): unknown =>
  k in o ? Object.getOwnPropertyDescriptor(o, k)?.value : undefined
export const strOf = (v: unknown) => (typeof v === 'string' ? v : undefined)
export const numOf = (v: unknown) => (typeof v === 'number' ? v : undefined)
export const strsOf = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined
/** A decision of a logged review or adapt: the change as it was, and what became of it. */
export type LoggedDecision = ReviewChange & Omit<AdaptChange, 'before'>
export const decisionOf = (d: unknown): LoggedDecision => {
  const o = isObject(d) ? d : {}
  const target = fieldOf(o, 'target')
  return {
    id: strOf(fieldOf(o, 'id')) ?? '',
    type: strOf(fieldOf(o, 'type')) ?? '',
    why: strOf(fieldOf(o, 'why')),
    target: isObject(target) ? target : null,
    before: fieldOf(o, 'before'),
    after: fieldOf(o, 'after'),
    routineName: strOf(fieldOf(o, 'routineName')) ?? null,
    status: strOf(fieldOf(o, 'status')),
    entry: numOf(fieldOf(o, 'entry')),
    exId: strOf(fieldOf(o, 'exId')),
    name: strOf(fieldOf(o, 'name')),
    to: strOf(fieldOf(o, 'to')),
    toName: strOf(fieldOf(o, 'toName')),
    reps: numOf(fieldOf(o, 'reps')),
    weight: numOf(fieldOf(o, 'weight')),
    sets: numOf(fieldOf(o, 'sets')),
    sec: numOf(fieldOf(o, 'sec')),
    pct: numOf(fieldOf(o, 'pct')),
    rest: numOf(fieldOf(o, 'rest')),
    place: strOf(fieldOf(o, 'place')),
  }
}
/** A log entry as the recap and the detail sheet read it. */
export interface LogView {
  id: string
  kind: string | undefined
  at: number | undefined
  summary: string | undefined
  decisions: LoggedDecision[]
  dismissed: boolean
  bundle: PlanBundle | undefined
  workout: { id?: string; name?: string; d?: string }
  score: number | undefined
  evidence: (DateWindow & { sessions?: number }) | undefined
  notes: string[] | undefined
  highlights: string[] | undefined
  watch: string[] | undefined
  nextTime: string[] | undefined
  rotation: boolean
  scheduled: boolean
  iteration: number
}
export const logViewOf = (e: CoachLogEntry): LogView => {
  const ev = e.evidence
  return {
    id: e.id,
    kind: e.kind,
    at: e.at,
    summary: e.summary,
    decisions: Array.isArray(e.decisions) ? e.decisions.map(decisionOf) : [],
    dismissed: !!e.dismissed,
    bundle: bundleOf(e.bundle),
    workout: debriefWorkoutOf(e.workout),
    score: numOf(e.score),
    evidence: isObject(ev)
      ? {
          from: strOf(fieldOf(ev, 'from')),
          to: strOf(fieldOf(ev, 'to')),
          sessions: numOf(fieldOf(ev, 'sessions')),
        }
      : undefined,
    notes: strsOf(e.notes),
    highlights: strsOf(e.highlights),
    watch: strsOf(e.watch),
    nextTime: strsOf(e.nextTime),
    rotation: !!e.rotation,
    scheduled: !!e.scheduled,
    iteration: numOf(e.iteration) ?? 0,
  }
}

/** The cohort comparison, from the server or the demo. */
export type CohortView = CoachCohort | DemoCohort | { ok: false; sharing?: undefined; people?: undefined }
/** The waiting proposal (as the status poll hands it over) in the shape the cards read. */
export const proposalOf = (p: NonNullable<CoachLiveStatus['pending']>): CoachProposalLike => ({
  ...p,
  changes: reviewChangesOf(p.changes),
  bundle: bundleOf(p.bundle),
})

// The intake answers as the plan request takes them: a missing answer, never a null one.
export const intakeOf = (p: CoachProfile | null | undefined) => ({
  ...(p || {}),
  goal: p?.goal ?? undefined,
  experience: p?.experience ?? undefined,
})
