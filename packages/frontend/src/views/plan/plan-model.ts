// Plan's plain pieces (migration-plan.md, C7a; were inside Plan.tsx): the remembered view, a
// weekday's routines, a new routine, and what the Schedule's loop shows.
import { useStore } from '../../store/useStore.ts'
import { DAYS, exCount, uid, todayISO, weekOrder, weekStartOf } from '../../lib/format.ts'
import { folderOf } from '../../lib/routine-folders.ts'
import { nav } from '../../lib/nav.ts'
import { DEFAULT_GLYPH } from '../../lib/glyphs.ts'
import { queueOf, queueView } from '../../lib/queue.ts'
import { queueRecovery, rotationIds, sequenceOf, isSimpleSequence, segmentAt } from '../../lib/rotation.ts'
import type { Routine } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'

export type PlanView = 'schedule' | 'routines'

// Plan has two views (v1.3.11): Schedule (how you train, and when) and Routines (what you
// train). The last one you looked at comes back: a per-device convenience, never synced, so it
// lives in this browser's storage and not in S.
export const PLAN_VIEW_KEY = 'gym_plan_view'
export const readView = (): PlanView => {
  try {
    return localStorage.getItem(PLAN_VIEW_KEY) === 'routines' ? 'routines' : 'schedule'
  } catch {
    return 'schedule'
  }
}
export const saveView = (v: PlanView) => {
  try {
    localStorage.setItem(PLAN_VIEW_KEY, v)
  } catch {
    /* private mode: the view just isn't remembered */
  }
}

// A weekday's routines in S.week: one id, several, or none.
export const dayIds = (v: string | string[] | undefined): string[] => (v == null ? [] : Array.isArray(v) ? v : [v])

// An empty routine, opened in its editor. From the Routines tab's header, and from the Schedule's
// empty state: "Build my own plan" on Home lands there, and it said "Make one" without a way to.
export function newRoutine() {
  const r: Routine = { id: uid(), name: 'New routine', emoji: DEFAULT_GLYPH, ex: [] }
  useStore.getState().update((s) => {
    s.routines.push(r)
  })
  nav('/plan/r/' + r.id)
}

/* The rotation editor. What it shows is the live pass when there is one, otherwise the saved
   sequence — S.rotation is only a definition, so the pass is the truth whenever it exists.
   Every edit writes straight through saveRotation: an edit IS the save (and, for a queue
   somebody else wrote, the adoption), so there is no half-edited state to lose. `since` and
   `startsOn` carry over, so progress already logged survives a reorder. */
export function loopModel(S: ProfileState) {
  const liveQ = queueOf(S)
  // A loop with rest days or a routine twice (#536) is edited as the whole saved sequence; its
  // pass is only the running segment of it. A simple loop shows its pass, as it always has.
  const fullSeq = sequenceOf(S)
  const ownLoop = !liveQ || (!!S.rotation && liveQ.rotationId === S.rotation.id)
  const looped = ownLoop && fullSeq.length > 0 && !isSimpleSequence(fullSeq)
  const seq: string[] = looped ? fullSeq : (liveQ?.ids ?? rotationIds(S))
  const seg = looped && liveQ ? segmentAt(fullSeq, S.rotation?.at) : null
  // A loop the app makes has no name of its own: Home shows it as 'Rotation' in the language on
  // screen. Stored as text, it stayed in the language it was made in (QA 2026-10-06).
  const seqLabel = liveQ?.label || S.rotation?.label || ''
  // Ownership, not presence: a planner's queue has no rotationId, or one that does not match the
  // saved rotation here — that's what makes it someone else's to write, not this app's.
  const managed = !!liveQ && !!S.rotation && liveQ.rotationId === S.rotation.id
  const external = !!liveQ && !managed
  const recovery = queueRecovery(S)
  const qv = liveQ ? queueView(S, todayISO()) : null
  return { liveQ, looped, seq, seg, seqLabel, external, recovery, qv }
}
export type LoopModel = ReturnType<typeof loopModel>

/** The state of loop row `i`: in a loop with rests or repeats the pass is the running segment, so
 *  only its rows have one; the rest of the loop is still ahead. */
export const loopItemAt = (m: LoopModel, i: number) =>
  m.seg
    ? i >= m.seg.start && i < m.seg.start + m.seg.ids.length
      ? m.qv?.items[i - m.seg.start]
      : null
    : m.qv?.items[i]

/** A routine's line on the Routines list: its exercises, the weekdays it is on (short, in the order
 *  the week runs), who sent it (a trainer, docs/TRAINERS.md `_by`), and in Edit its folder. */
export function routineSub(S: ProfileState, r: Routine, edit: boolean) {
  const days = weekOrder(weekStartOf(S))
    .filter((d) => dayIds(S.week[d]).includes(r.id))
    .map((d) => DAYS[d])
  return [
    exCount(r.ex.length),
    days.join(', '),
    r._by?.kind === 'trainer' && r._by.name ? `from ${r._by.name}` : null,
    edit ? folderOf(r) : null,
  ]
    .filter(Boolean)
    .join(' · ')
}
