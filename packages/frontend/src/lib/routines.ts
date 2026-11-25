import { uid } from './format.ts'
import { defaultConfig, isBw, modeOf, MAX_PLANNED_WARMUPS, NOTE_MAX } from './history.ts'
import { isAssisted, isBodyweightEq, isCardio } from './exercises.ts'
import { sessionsFor } from './progression.ts'
import { isWarmupRow } from './workout-model.ts'
import { ownExerciseRest } from './supersetFlow.ts'
import { warmupModeOf, ownRowsOf, ownRowsFromSession, sameOwnRows } from './warmup-ramp.ts'
import { isRungRow } from './warmup-snap.ts'
import type { ActiveEntry, AppState, OwnWarmupRow, Routine, RoutineSlot, WorkoutEntry } from './domain-types.ts'

interface RoutineSnapshot {
  routine: Routine
  index: number
  week: Record<string, number>
  dayPlan: Record<string, string>
  seqAt: number
  queueAt: number
}

type Setup = { restSec: number; note: string; warmupSets?: number; warmupRows?: OwnWarmupRow[] }
type RoutineChange =
  | { key: 'restSec' | 'warmupSets'; from: number; to: number }
  | { key: 'note'; from: string; to: string }
  | { key: 'warmupRows'; from: OwnWarmupRow[] | null; to: OwnWarmupRow[] }

const idsOf = (value?: string | string[] | undefined): string[] => Array.isArray(value) ? value : value == null ? [] : [value]

/**
 * Create a deep copy of a routine with a new id and a "(Copy)" suffix.
 * All exercises and their configuration are preserved independently.
 */
export function copyRoutine(routine: Routine, suffix = 'Copy') {
  const copy = structuredClone(routine)
  copy.id = uid()
  // "Push (Copy)" copied again becomes "Push (Copy 2)", not "Push (Copy) (Copy)".
  const esc = suffix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const m = new RegExp('^(.*) \\(' + esc + '(?: (\\d+))?\\)$').exec(routine.name || '')
  copy.name = m ? m[1] + ' (' + suffix + ' ' + ((Number(m[2]) || 1) + 1) + ')' : routine.name + ' (' + suffix + ')'
  return copy
}

/**
 * Delete a routine and every pointer to it, in place on a store draft. A weekday holds a list of
 * routine ids, so the deleted one is pulled from each day and the key dropped when it empties
 * (never store []); a day that never named it is left exactly as it was. A per-date reschedule
 * (dayPlan) naming it goes too: left behind, the day still counts as overridden and wears a
 * "rescheduled" badge for good with no way to clear it.
 *
 * Plan's swipe, RoutineEdit's button and the Coach's remove-routine all delete through here, so
 * the next thing that learns to point at a routine is cleaned up in one place, not three.
 * Returns the dropped dayPlan entries ({ iso: id }), which the Coach records so a revert can put
 * them back.
 */
export function deleteRoutine(s: AppState, id: string) {
  s.routines = (s.routines || []).filter((r) => r.id !== id)
  const week = s.week
  if (week) {
    for (const [d, value] of Object.entries(week)) {
      const ids = idsOf(value)
      if (!ids.includes(id)) continue
      const next = ids.filter((rid) => rid !== id)
      if (next.length) week[d] = next
      else delete week[d]
    }
  }
  const dropped: Record<string, string> = {}
  const dayPlan = s.dayPlan
  if (dayPlan) {
    for (const [iso, value] of Object.entries(dayPlan)) {
      if (value === id) {
        dropped[iso] = id
        delete dayPlan[iso]
      }
    }
  }
  return dropped
}

/**
 * Everything deleteRoutine is about to take away, so an Undo can put the routine back where it
 * was (Plan's swipe and minus, v1.3.11): the routine itself and its place in the list, its place
 * on each weekday that holds it, the reschedules that name it, and its places in the saved loop
 * and the live queue. deleteRoutine leaves the last two alone (an id that no longer resolves is
 * skipped where they are read), but a save in between may have dropped it, so they are kept too.
 * Null when there is no such routine.
 */
export function routineSnapshot(S: AppState, id: string): RoutineSnapshot | null {
  const routines = S.routines || []
  const index = routines.findIndex((r) => r.id === id)
  const routine = routines[index]
  if (!routine) return null
  const week: Record<string, number> = {}
  for (const [d, value] of Object.entries(S.week || {})) {
    const at = idsOf(value).indexOf(id)
    if (at >= 0) week[d] = at
  }
  const dayPlan: Record<string, string> = {}
  for (const [iso, value] of Object.entries(S.dayPlan || {})) {
    if (value === id) dayPlan[iso] = id
  }
  const seqAt = Array.isArray(S.rotation?.sequence) ? S.rotation.sequence.indexOf(id) : -1
  const queueAt = Array.isArray(S.queue?.ids) ? S.queue.ids.indexOf(id) : -1
  return { routine: structuredClone(routine), index, week, dayPlan, seqAt, queueAt }
}

const putBack = (list: string[], at: number, id: string) => {
  if (list.includes(id)) return list
  const next = list.slice()
  next.splice(Math.min(at, next.length), 0, id)
  return next
}

/**
 * Undo for deleteRoutine, in place on a store draft, from a routineSnapshot taken just before it.
 * Each pointer goes back to its old position, or to the end of a list that has since got
 * shorter; a reschedule only where that date has not been planned again since. False, and nothing
 * changed, when a routine with that id exists again (another device put it back first).
 */
export function restoreRoutine(s: AppState, snap?: RoutineSnapshot | null | undefined) {
  if (!snap?.routine || !Array.isArray(s.routines)) return false
  const id = snap.routine.id
  if (s.routines.some((r) => r.id === id)) return false
  s.routines.splice(Math.min(snap.index, s.routines.length), 0, structuredClone(snap.routine))
  for (const [d, at] of Object.entries(snap.week)) {
    const week = (s.week ??= {})
    week[d] = putBack(idsOf(week[d]), at, id)
  }
  for (const iso of Object.keys(snap.dayPlan)) {
    const dayPlan = (s.dayPlan ??= {})
    dayPlan[iso] ??= id
  }
  if (snap.seqAt >= 0 && Array.isArray(s.rotation?.sequence)) {
    s.rotation = { ...s.rotation, sequence: putBack(s.rotation.sequence, snap.seqAt, id) }
  }
  if (snap.queueAt >= 0 && Array.isArray(s.queue?.ids))
    s.queue = { ...s.queue, ids: putBack(s.queue.ids, snap.queueAt, id) }
  return true
}

/**
 * A routine slot with another exercise in it (#110): the machine you planned around is gone, or
 * a variation takes over the lift for a block. The slot keeps its place and what was set up for
 * it — sets, reps, weight, rest, warm-ups, the progression rule, the note, its superset — and only
 * the exercise changes. The old way (remove, add, configure again) lost all of that.
 *
 * Some things cannot come along. A cardio slot is minutes at a speed and a lifting slot is sets
 * of reps at a load, so between the two only the note, the rest and the superset carry over and
 * the rest starts from the new exercise's defaults. A load means something else once the new
 * exercise is bodyweight where the old one was not, or the other way round: 60 kg on a bench is
 * not 60 kg added to a push-up. The same goes for an assistance machine, where the number is
 * help rather than load: 40 kg off a pull-up is not 40 kg on a pulldown. There the weight goes
 * back to 0. The bodyweight, assisted and per-side flags describe the movement, not the
 * prescription, so they are dropped and the new exercise follows its own, the way the Coach's
 * swap does (lib/coach.js): a split squat's "per side" would split a back squat's reps into L/R.
 *
 * What is not carried is history. Progress belongs to a routine and an exercise together (#216),
 * so the new exercise starts on its own line — its own sessions in this routine, and until there
 * are any, the slot's numbers — and the old exercise keeps its sessions, ready if it comes back.
 * That is also why the old exercise's weight gives way to the new one's own wherever the new one
 * has been logged (`S`, and the routine `rid` the slot is in): the next session reads a slot
 * weight that differs from the one its last session was planned at as a deliberate edit, and
 * opens there (#275, nextPrescription). An 80 kg barbell bench carried onto dumbbells trained at
 * 30 would open the dumbbells at 80 — and only when the two rep schemes differed, because a
 * plan whose sets and reps match just carries on. With the new exercise's own planned weight in
 * the slot, its history decides either way. One never logged keeps the slot's weight, since
 * there is nothing better to start from.
 *
 * Picking the exercise that is already in the slot replaces nothing, and changes nothing.
 */
// The slot's planned substitutes stay with the slot (lib/routine-backups.js), less the exercise
// that now fills it: a backup of itself means nothing.
function dropSelfBackup(out: RoutineSlot) {
  if (!Array.isArray(out.subs)) {
    delete out.subCfg
    return out
  }
  const subs = out.subs.filter((x) => x !== out.id)
  if (subs.length) out.subs = subs
  else delete out.subs
  // A backup's own plan (#978) goes with it: none for the exercise now in the slot.
  if (out.subCfg && typeof out.subCfg === 'object') {
    const left = Object.fromEntries(Object.entries(out.subCfg).filter(([k]) => subs.includes(k)))
    if (Object.keys(left).length) out.subCfg = left
    else delete out.subCfg
  } else delete out.subCfg
  return out
}

export function replaceSlotExercise(slot: Partial<RoutineSlot> | null | undefined, id: string, S?: AppState | null, rid?: string | null): RoutineSlot {
  const old: Partial<RoutineSlot> = slot || {}
  if (old.id === id) return { ...old, id }
  if ((modeOf(old) === 'cardio') !== isCardio(id)) {
    const kept = (['sg', 'note', 'restSec', 'restOff', 'subs', 'subCfg'] as const).filter((key) => old[key] != null)
    // With the profile: a walk swapped in opens at a round 3 mph where speeds read in mph (lib/cardio-kind.js).
    return dropSelfBackup({
      id,
      ...defaultConfig(id, undefined, S),
      ...Object.fromEntries(kept.map((key) => [key, old[key]])),
    })
  }
  const { id: _replaced, bodyweight: _flag, assisted: _assisted, side: _side, ...carried } = old
  const out = dropSelfBackup({ id, ...carried })
  if (isCardio(id)) return out
  if (isBw(old) !== isBodyweightEq(id)) {
    out.weight = 0
    // A rep ceiling belongs to bodyweight work: it adds sets where there is no load to add.
    delete out.repsMax
  }
  if (isAssisted(old) !== isAssisted(id)) out.weight = 0
  // The session the next prescription will read for this slot (nextPrescription), so the weight
  // put here is the one that session was planned at: the restart rule then sees no edit and
  // holds at what was lifted, or the plan carries on from it. A session saved before plans were
  // stamped has no planned weight, and what was lifted in it is the nearest thing.
  const mode = modeOf(out)
  const last = S
    ? sessionsFor(S, id, out, rid)
        .filter((s) => s.mode === mode)
        .at(-1)
    : null
  if (last) out.weight = last.planned?.weight ?? last.weight ?? 0
  return out
}

/**
 * Where a running session's exercise sits in the routine it was built from, as an index into
 * `routine.ex`, or -1 when it does not sit anywhere: a freestyle exercise, one added from
 * another routine, one swapped for something the routine never had.
 *
 * A session entry keeps the routine it came from (`rid`), and a combined day can hold the same
 * exercise twice, so the match is by position among the twins: the second bench press of that
 * routine in the session is the routine's second bench press.
 */
export function routineSlotIndex(routine: Routine | null | undefined, entries: readonly WorkoutEntry[] | null | undefined, idx: number) {
  const entry = entries?.[idx]
  if (!entries || !entry || !routine || !Array.isArray(routine.ex) || entry.rid !== routine.id) return -1
  const twinsBefore = entries.slice(0, idx).filter((e) => e && e.rid === routine.id && e.id === entry.id).length
  let seen = 0
  for (let i = 0; i < routine.ex.length; i++) {
    if (routine.ex[i]?.id === entry.id && seen++ === twinsBefore) return i
  }
  return -1
}

// What the exercise config sheet writes into a routine slot that a session can also change: the
// warm-ups added or removed on the exercise, and the rest and the note its settings sheet edits.
// A key that does not apply to the exercise is left out, so it can never overwrite the slot's own:
// a cardio interval has no warm-ups, and rest-pause builds its own warm-up row (ExConfig hides
// the stepper for both).
// A rest reads as one number: its own seconds, 0 for the default, and -1 for "No timer" (restOff).
const restOf = (x: { restSec?: number; restOff?: boolean }) => {
  const own = ownExerciseRest(x)
  return own === 0 ? -1 : own || 0
}

function setupOf(entry: ActiveEntry, slot: RoutineSlot, floor: number) {
  const target = entry.target || {}
  const out: Setup = {
    restSec: restOf(target),
    note: String(target.note || '')
      .trim()
      .slice(0, NOTE_MAX),
  }
  if (modeOf({ ...target, id: entry.id }) !== 'cardio' && target.intensifier?.type !== 'restpause') {
    // A slot that chose its warm-ups, or a session whose warm-ups were generated (lib/warmup-ramp.js),
    // keeps them as a block of rows; only the older ramp-set slots count them.
    const rows = ownWarmupsChange(slot, entry, floor)
    if (rows !== undefined) {
      if (rows) out.warmupRows = rows
    } else out.warmupSets = Math.min(MAX_PLANNED_WARMUPS, (entry.sets || []).filter(isWarmupRow).length)
  }
  return out
}

/**
 * The block of your own a session's warm-ups would save into its slot (#525), or null when there
 * is nothing new to keep, or undefined for an older ramp-set slot (those keep their count). Only
 * warm-ups you touched count as yours: a generated block left alone is the generator's, and
 * saving it would freeze today's rounding. `force` keeps them anyway ("Keep these warm-ups").
 */
export function ownWarmupsChange(slot?: RoutineSlot | null | undefined, entry?: Pick<ActiveEntry, 'sets'> | null | undefined, floor = 0, { force = false } = {}) {
  const warm = (entry?.sets || []).filter(isWarmupRow)
  const chose = warmupModeOf(slot)
  if (!force && !chose && !warm.some(isRungRow)) return undefined
  const saved = chose === 'own' ? ownRowsOf(slot) : []
  const touched = warm.some((r) => r.edited === true) || (chose === 'own' && warm.length !== saved.length)
  if (!force && !touched) return null
  const own = ownRowsFromSession(entry?.sets || [], floor)
  if (!own) return null
  if (chose === 'own' && sameOwnRows(saved, own)) return null
  return own
}

/**
 * What a running session's exercise would change in its routine, or null when there is nothing
 * to change: the exercise has no routine slot, or the slot already says what the session did.
 * `changes` are `{ key, from, to }` for `warmupSets`, `restSec` and `note`.
 *
 * Warm-ups added in a session used to last that session only, and so did anything edited on the
 * exercise's settings sheet from inside it (Progression settings opens the same sheet the routine
 * editor does). Sets, reps and weight are not offered: the progression engine moves those every
 * session, and the routine is the plan it reads them against.
 */
export function routineChangesFromEntry(routine: Routine | null | undefined, entries: readonly ActiveEntry[] | null | undefined, idx: number, floor = 0) {
  const at = routineSlotIndex(routine, entries, idx)
  const slot = routine?.ex[at]
  const entry = entries?.[idx]
  if (!slot || !entry) return null
  const now = setupOf(entry, slot, floor)
  const changes: RoutineChange[] = []
  if (now.warmupRows)
    changes.push({ key: 'warmupRows', from: warmupModeOf(slot) === 'own' ? ownRowsOf(slot) : null, to: now.warmupRows })
  const warmupSets = Math.max(0, Math.round(Number(slot.warmupSets)) || 0)
  if (now.warmupSets !== undefined && now.warmupSets !== warmupSets)
    changes.push({ key: 'warmupSets', from: warmupSets, to: now.warmupSets })
  const restSec = restOf(slot)
  if (now.restSec !== restSec) changes.push({ key: 'restSec', from: restSec, to: now.restSec })
  const note = String(slot.note || '').trim()
  if (now.note !== note) changes.push({ key: 'note', from: note, to: now.note })
  return changes.length ? { at, changes } : null
}

/**
 * Write those changes into the routine, in place on a store draft, the way the config sheet
 * does: a key is only stored when it has a value, so "no warm-ups" removes it instead of leaving
 * a 0 that no plan file ever had. Returns the changes it applied, or null.
 */
export function updateRoutineFromEntry(routine: Routine, entries: readonly ActiveEntry[], idx: number, floor = 0) {
  const found = routineChangesFromEntry(routine, entries, idx, floor)
  if (!found) return null
  const slot = routine.ex[found.at]
  if (!slot) return null
  for (const { key, to } of found.changes) {
    // A block of your own replaces whatever the slot warmed up with before.
    if (key === 'warmupRows') {
      keepOwnWarmups(slot, to)
      continue
    }
    // "No timer" is stored as restOff, never as a negative rest an older app would misread.
    if (key === 'restSec') delete slot.restOff
    if (key === 'restSec' && to < 0) {
      delete slot.restSec
      slot.restOff = true
    } else if (key === 'note') {
      if (to) slot.note = to
      else delete slot.note
    } else if (to) slot[key] = to
    else delete slot[key]
  }
  return found.changes
}

/** The slot warms up with `rows` from now on: its own block, the older count gone. */
export function keepOwnWarmups(slot: RoutineSlot, rows: OwnWarmupRow[]) {
  slot.warmup = 'own'
  slot.warmupRows = rows
  delete slot.warmupSets
}
