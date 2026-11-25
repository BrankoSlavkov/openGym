import type { SetRow } from '../../lib/domain-types.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI, type UIState } from '../../store/useUI.ts'
import { removeRowAt, setSpanAt, copyRowAt, copySpanAt, insertRowAt, cleanupSg } from '../../lib/history.ts'
import { isWarmupRow } from '../../lib/workout-model.ts'

/* ---------- swipe on sets: delete, undo, copy (v1.3.11) ---------- */
// The swipe, the set-number menu and the Undo on the toast all come through here, so a set is
// removed, put back and copied the same way whichever you used, and always through the store's
// normal update: the sync sees an ordinary edit (with its _rev/baseRev), never an old snapshot
// written back over newer state.
//
// Rows have no id of their own, so whatever points at a row by its index has to move with it:
// the running hold (its callback writes the seconds to a row) and the rest a set started
// (timer.forSet). Removing the set either one belongs to stops it first; Undo does not start it
// again. Rows above or below just shift.
export const hold: { at: { owner: HoldRow; idx: number; i: number } | null } = { at: null } // the row a running hold will write to (startTimed)
let flashSeq = 0
/** The row a hold was started for (startTimed, or the restored hold's owner). */
export interface HoldRow {
  idx: number
  i: number
}
// UI state written from here and from effects; a test that stubs the UI store without setState
// simply does not see it.
export const setUI = (patch: Partial<UIState>) => useUI.setState?.(patch)
const shiftRowRefs = (idx: number, from: number, by: number) => {
  if (hold.at && hold.at.idx === idx && hold.at.i >= from) hold.at = { ...hold.at, i: hold.at.i + by }
  // The hold's saved owner (useUI.work.owner, what a reload brings it back to) moves with it.
  const wk = useUI.getState().work
  if (wk?.owner && wk.owner.idx === idx && wk.owner.i >= from)
    setUI({ work: { ...wk, owner: { ...wk.owner, i: wk.owner.i + by } } })
  const rest = useUI.getState().timer
  if (rest && rest.forIdx === idx && rest.forSet != null && rest.forSet >= from)
    setUI({ timer: { ...rest, forSet: rest.forSet + by } })
}
/** The number a set row shows: counted per phase (warm-ups and work sets each from 1), and a
 *  timed per-side L/R pair as one set. */
export function setNumberAt(sets: readonly SetRow[], i: number) {
  const s = sets[i]
  const warm = isWarmupRow(s)
  const phaseNum = sets.slice(0, i + 1).filter((x) => isWarmupRow(x) === warm).length
  return s?.side ? Math.ceil(phaseNum / 2) : phaseNum
}
/** Removes set `i` of active entry `idx`, with an Undo on the toast. In a live session one set
 *  always stays (removeRowAt); the editor of a saved workout may take them all. */
/** What Undo needs to put removed rows back (deleteActiveSet). */
export interface DeletedSet {
  activeId: string | null | undefined
  idx: number
  entryId: string | undefined
  i: number
  rows?: SetRow[]
  /** One row, as tokens from before pairs were removed together carried it. */
  row?: SetRow
}

export function deleteActiveSet(idx: number, i: number, { editing = false } = {}) {
  const A = useStore.getState().S.active
  const e = A?.entries?.[idx]
  const row = e?.sets?.[i]
  if (!A || !e?.sets || !row) return false
  const ui = useUI.getState()
  // A timed per-side hold is an L row and an R row that read as one set: both go, and both come back.
  const [start, count] = setSpanAt(e.sets, i)
  if (!editing && e.sets.length <= count) {
    ui.toast('Keep at least one set, champ')
    return false
  }
  const inSpan = (j: number | null | undefined) => j != null && j >= start && j < start + count
  let stopped = false
  const holdHere =
    ui.work &&
    ((hold.at && hold.at.idx === idx && inSpan(hold.at.i)) ||
      (ui.work.owner && ui.work.owner.idx === idx && inSpan(ui.work.owner.i)))
  if (holdHere) {
    hold.at = null
    ui.stopWork()
    stopped = true
  }
  const rest = ui.timer
  if (rest && rest.forIdx === idx && inSpan(rest.forSet)) {
    ui.stopRest()
    stopped = !rest.ready || stopped
  }
  shiftRowRefs(idx, start + count, -count)
  const n = setNumberAt(e.sets, i)
  const warm = isWarmupRow(row)
  const token: DeletedSet = {
    activeId: A.id,
    idx,
    entryId: e.id,
    i: start,
    rows: structuredClone(e.sets.slice(start, start + count)),
  }
  useStore.getState().update((s) => {
    const en = s.active?.entries?.[idx]
    if (!en?.sets) return
    if (editing) en.sets.splice(start, count)
    else en.sets = removeRowAt(en.sets, i)
  }, true)
  const msg = warm ? 'Warm-up gone.' : stopped ? `Set ${n} gone. Its timer stopped too.` : `Set ${n} gone.`
  ui.toast(msg, { action: 'Undo', onAction: () => undoDeleteSet(token) })
  return true
}
/** Puts a removed set back exactly as it was, at its old place in the same exercise. If the
 *  exercise moved, it is found by its id; if it is gone, or the workout is, there is nothing to
 *  put it back into. */
export function undoDeleteSet(token: DeletedSet) {
  const A = useStore.getState().S.active
  const ui = useUI.getState()
  const at =
    !A || A.id !== token.activeId
      ? -1
      : A.entries[token.idx]?.id === token.entryId
        ? token.idx
        : A.entries.findIndex((en) => en.id === token.entryId)
  if (at < 0) {
    ui.toast('Too late, that one’s gone')
    return false
  }
  const rows = token.rows || (token.row ? [token.row] : [])
  const i = Math.min(token.i, A?.entries[at]?.sets?.length ?? 0)
  shiftRowRefs(at, i, rows.length)
  useStore.getState().update((s) => {
    const en = s.active?.entries[at]
    if (!en) return
    en.sets = rows.reduce((acc, r, k) => insertRowAt(acc, i + k, r), en.sets ?? [])
  }, true)
  setUI({ setFlash: { idx: at, i, id: ++flashSeq } })
  return true
}
/** "One more like this one": a copy of set `i` right below it (lib/history.js copyRowAt). */
export function copyActiveSet(idx: number, i: number) {
  const e = useStore.getState().S.active?.entries?.[idx]
  if (!e?.sets?.[i]) return false
  const { start, end } = copySpanAt(e.sets, i)
  shiftRowRefs(idx, end + 1, end - start + 1)
  useStore.getState().update((s) => {
    const en = s.active?.entries?.[idx]
    if (en?.sets) en.sets = copyRowAt(en.sets, i)
  }, true)
  setUI({ setFlash: { idx, i: end + 1, id: ++flashSeq } })
  useUI.getState().toast('Copied. One more like that one.')
  return true
}

export function removeActiveExercise(idx: number) {
  // Clear the work callback before indexes can shift. This also protects a confirmation sheet
  // that was opened first and confirmed after a timed hold started.
  useUI.getState().stopWork()
  // A rest countdown belongs to the exercise whose set started it (timer.forIdx). Removing that
  // exercise ends the rest — there is nothing left to rest for. Removing any other exercise
  // keeps the countdown and only re-points it, so a pause you are in the middle of survives
  // tidying up the list.
  const rest = useUI.getState().timer
  if (rest && rest.forIdx === idx) useUI.getState().stopRest()
  else useUI.getState().shiftRestOwner(idx + 1, -1)
  useStore.getState().update((s) => {
    if (!s.active || !Array.isArray(s.active.entries)) return
    if (idx < 0 || idx >= s.active.entries.length) return
    s.active.entries.splice(idx, 1)
    cleanupSg(s.active.entries)
    if (s.active.cur != null && idx < s.active.cur) s.active.cur--
    if ((s.active.cur ?? 0) >= s.active.entries.length) s.active.cur = Math.max(0, s.active.entries.length - 1)
  }, true)
}
