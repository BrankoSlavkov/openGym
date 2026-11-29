/** @jsxImportSource @solidjs/web */
// The Muscles card's Sets view, a memo per step (migration-plan.md, D5b): an edit of the plan does
// not read the history again, a new workout not the plan. The reading is muscle-sets-model.ts.
import { createMemo, type Accessor } from 'solid-js'
import { isHardSet } from '../../lib/effort.ts'
import { loadOfWeeklyPlan, loadOfWorkouts } from '../../lib/muscles.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import type { ProfileState } from '../../store/useStore.ts'
import type { MusclePicks } from './create-muscle-picks.solid.ts'
import { hasHardSets, missedMuscles, muscleRow, muscleRows, rowScale, weekAt, workoutsIn } from './muscle-sets-model.ts'
import { MUSCLE_ROWS, weeksIn } from './muscles.ts'
import { STATS_FIELDS } from './stats-fields.ts'

export function createMuscleSets(profile: Accessor<ProfileState>, now: Accessor<number>, picks: MusclePicks) {
  const S = createProfileView(profile, STATS_FIELDS.sets)
  const targets = createProfileView(profile, STATS_FIELDS.targets)
  const planS = createProfileView(profile, STATS_FIELDS.plan, { daily: true })
  const weekly = createMemo(() => picks.win() === 7)
  const planned = createMemo(() => picks.mode() === 'planned')
  // `now` is read for the date: the week and the window move on with the day.
  const week = createMemo(() => {
    now()
    return weekAt(S(), picks.weekOffset())
  })
  const inWin = createMemo(() => workoutsIn(S(), picks.win(), week(), now()))
  const rated = createMemo(() => hasHardSets(inWin()))
  const hardOnly = createMemo(() => !planned() && !weekly() && picks.hard() && rated())
  const done = createMemo(() => loadOfWorkouts(inWin(), hardOnly() ? isHardSet : null))
  const plan = createMemo(() => loadOfWeeklyPlan(planS()))
  const hasPlan = createMemo(() => Object.values(plan()).some((v) => v > 0))
  const tickOn = createMemo(() => !planned() && weekly() && picks.weekOffset() === 0 && hasPlan())
  const weeks = createMemo(() => (weekly() ? 1 : weeksIn(picks.win(), inWin(), now())))
  const rowOf = (m: string) =>
    muscleRow(
      targets(),
      m,
      planned() ? (plan()[m] ?? 0) : (done()[m] || 0) / weeks(),
      tickOn() ? (plan()[m] ?? 0) : null,
    )
  const all = createMemo(() => muscleRows(rowOf))
  const top = createMemo(() => rowScale(all()))
  // Five rows until Show more, or the muscle picked on the map alone.
  const rows = createMemo(() => {
    const m = picks.sel()
    return m ? [rowOf(m)] : picks.more() ? all() : all().slice(0, MUSCLE_ROWS)
  })
  // A muscle not trained and not on a row is a chip under the bars.
  const missed = createMemo(() => (planned() || picks.sel() || !inWin().length ? [] : missedMuscles(done(), rows())))
  const empty = createMemo(() => (planned() ? !hasPlan() : !inWin().length && !tickOn()))
  // The picked muscle when it was not trained: its exercises are one tap away.
  const find = createMemo(() => {
    const m = picks.sel()
    return m && !planned() && !((done()[m] ?? 0) > 0) ? m : null
  })
  return {
    weekly,
    planned,
    week,
    rated,
    hardOnly,
    load: () => (planned() ? plan() : done()),
    tickOn,
    all,
    top,
    rows,
    missed,
    empty,
    find,
  }
}

export type MuscleSets = ReturnType<typeof createMuscleSets>
