// Today's sessions on Home, each on its own row: the ones already logged, and what is still to do.
//
// A session finished today is not offered again. Its routine counts as covered, so Home and the
// tab bar's Start stop starting it a second time, and its row opens the logged workout to edit
// instead (lib/session-edit.js). A queue session is never covered by an earlier workout: the
// queue only names one it does not count as done yet.
//
// A day planned with several routines on its own date (`S.dayPlan[iso]` as a list, written by an
// importer that plans one class at a time) is that many separate sessions, one row each. A
// weekday holding several routines stays the one combined session it always was.
import { effectiveRoutineIds } from './history.js'
import { queueOf } from './queue.js'

const idsOf = w => (Array.isArray(w?.routineIds) ? w.routineIds : w?.routineId ? [w.routineId] : [])

/**
 * `done`: the workouts logged on `iso`, oldest first. `todo`: the sessions still to start, each a
 * list of routine ids (a combined weekday is one list). `planned`: every routine id planned.
 */
export function todaySessions(S, iso) {
  const done = (S.workouts || []).filter(w => w && w.d === iso)
  const queueIds = queueOf(S)?.ids || []
  const covered = id => !queueIds.includes(id) && done.some(w => idsOf(w).includes(id))
  const planned = effectiveRoutineIds(S, iso, iso)
  const left = planned.filter(id => !covered(id))
  const separate = Array.isArray(S.dayPlan?.[iso])
  const todo = separate ? left.map(id => [id]) : left.length ? [left] : []
  return { done, todo, planned }
}
