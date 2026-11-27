// Undo for Plan's two removals (v1.3.11), moved out of Plan.tsx (migration-plan.md, C7a) so the
// Solid screen and its tests share them. Both go through the store's normal update, so sync sees
// an ordinary edit (a routine put back clears its own removal stamp, lib/sync-merge.js).
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { deleteRoutine, restoreRoutine, routineSnapshot } from '../../lib/routines.ts'
import { queueOf } from '../../lib/queue.ts'
import { markUndone, undoMarks } from '../../lib/sync-merge.ts'
import { scheduleModeOf, rotationIds, saveRotation, sequenceOf, isSimpleSequence, REST } from '../../lib/rotation.ts'
import type { AppState, DayPlan, Queue, Rotation } from '../../lib/domain-types.ts'
import type { UndoChangeMarks } from '../../lib/sync-merge.ts'

/** What deleteRoutineWithUndo keeps for its Undo: the routine's snapshot and what the removal moved. */
type DeletedRoutine = NonNullable<ReturnType<typeof routineSnapshot>> & { marks?: UndoChangeMarks }
/** What takeOutOfLoop keeps for its Undo (undoTakeOut). */
export interface TakenOut {
  id: string
  at: number
  label: string
  snap: { rotation: Rotation | null; queue: Queue | null; dayPlan: DayPlan }
  mark: string
  marks: UndoChangeMarks
}
/** Deletes a routine with an Undo toast in place of a confirm: the toast puts it back exactly,
 *  list place, weekdays, reschedules and loop included (lib/routines.js routineSnapshot). */
export function deleteRoutineWithUndo(id: string) {
  const st = useStore.getState()
  const found = routineSnapshot(st.S, id)
  if (!found) return false
  const snap: DeletedRoutine = found
  const before = st.S
  st.update((s) => {
    deleteRoutine(s, id)
  })
  // What the removal moved (weekdays, reschedules, the loop), for the Undo to mark as put back:
  // a change another device made to one of them before it saw the removal then still wins.
  snap.marks = undoMarks(before, useStore.getState().S)
  useUI.getState().toast(`“${snap.routine.name}” gone.`, { action: 'Undo', onAction: () => undoDeleteRoutine(snap) })
  return true
}
export function undoDeleteRoutine(snap: DeletedRoutine) {
  let ok = false
  useStore.getState().update((s) => {
    ok = restoreRoutine(s, snap)
    if (ok && snap.marks) markUndone(s, snap.marks)
  })
  // False when a sync brought it back first (another device's Undo, or its later edit).
  if (!ok) useUI.getState().toast('It’s already back.')
  return ok
}

/** Takes a routine out of the loop (the swipe and the edit-mode minus), with an Undo. The removal
 *  is the editor's own (`setSeq`), which may sweep the routine's future pins or roll a finished
 *  round over; so while the loop is still what the removal left, Undo puts the loop, the round and
 *  the swept pins back as they were. Once something else changed the loop, it just slots the
 *  routine back in at its old place, through the same save an edit uses. */
export function takeOutOfLoop(
  idOrAt: string | number,
  setSeq: (ids: string[]) => void,
  seq: readonly string[],
  label: string,
) {
  // By position: a loop may hold a routine twice, or several rest days (#536). An id means its
  // first place, as before.
  const at = typeof idOrAt === 'number' ? idOrAt : seq.indexOf(idOrAt)
  if (at < 0 || at >= seq.length) return false
  const id = seq[at]
  if (id == null) return false
  const before = useStore.getState().S
  const snap = structuredClone({
    rotation: before.rotation ?? null,
    queue: before.queue ?? null,
    dayPlan: before.dayPlan ?? {},
  })
  setSeq(seq.filter((x, i) => i !== at))
  const after = useStore.getState().S
  const mark = loopMark(after)
  const marks = undoMarks(before, after)
  const name = id === REST ? 'Rest day' : (before.routines.find((r) => r.id === id)?.name ?? id)
  useUI.getState().toast(`“${name}” is out of the loop.`, {
    action: 'Undo',
    onAction: () => undoTakeOut({ id, at, label, snap, mark, marks }),
  })
  return true
}
// What the loop looked like right after a removal: the saved loop, the pass and the mode switch.
const loopMark = (S: AppState) => JSON.stringify([S.rotation ?? null, S.queue ?? null, S.scheduleMode ?? null])
export function undoTakeOut({ id, at, label, snap, mark, marks }: TakenOut) {
  if (id !== REST && !useStore.getState().S.routines.some((r) => r.id === id)) {
    useUI.getState().toast('Too late, that one’s gone')
    return false
  }
  useStore.getState().update((s) => {
    if (loopMark(s) === mark) {
      s.rotation = snap.rotation
      s.queue = snap.queue
      const pins = Object.entries(snap.dayPlan).filter(([iso]) => s.dayPlan?.[iso] == null)
      if (pins.length) s.dayPlan = { ...(s.dayPlan || {}), ...Object.fromEntries(pins) }
      // Put back exactly: a reorder another device made before it saw the removal still wins.
      if (marks) markUndone(s, marks)
      return
    }
    // Only a loop that is still this app's and still running gets a pass written. After "Fixed
    // week", or with a coach's or planner's queue in charge, a new pass would quietly take over
    // again, so the routine just goes back into the saved loop for the next time it starts.
    const q = queueOf(s)
    const ours =
      scheduleModeOf(s) === 'rotation' && (!s.queue || (!!q && !!s.rotation && q.rotationId === s.rotation.id))
    if (!ours) {
      const seq = Array.isArray(s.rotation?.sequence) ? s.rotation.sequence : null
      if (seq && (id === REST || !isSimpleSequence(seq) || !seq.includes(id))) {
        const next = seq.slice()
        next.splice(Math.min(at, next.length), 0, id)
        if (s.rotation) s.rotation = { ...s.rotation, sequence: next }
      }
      return
    }
    const full = sequenceOf(s)
    const looped = full.length && !isSimpleSequence(full)
    const ids = looped ? full : (q?.ids ?? rotationIds(s))
    if (!looped && id !== REST && ids.includes(id)) return
    const next = ids.slice()
    next.splice(Math.min(at, next.length), 0, id)
    saveRotation(s, next, s.queue?.label || s.rotation?.label || label)
  })
  return true
}
