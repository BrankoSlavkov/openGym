// The Exercise progress card's figures (moved out of views/Stats.tsx), without a framework: which
// exercises have a history, and one exercise read for its charts. create-exercise-progress.solid.ts
// keeps each in a memo of its own.
import { EXIDX, betterWeight } from '../../lib/exercises.ts'
import {
  modeOf,
  entriesForExercise,
  metricModeForEntry,
  bestWeightForEntry,
  completedRepsOf,
} from '../../lib/history.ts'
import { fmtNum, exerciseNameText } from '../../lib/format.ts'
import { speedLabel, toSpeed } from '../../lib/speed.ts'
import { avgRir, toScale } from '../../lib/effort.ts'
import { exerciseLookups } from './exercise-lookups.ts'
import type { ExPoint } from './shared.ts'
import type { AppState, SetRow } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'
import type { ChartPoint } from '../../components/line-chart-core.ts'

/** The exercises with a history, by their current figure, and how the history reads each. */
export function exerciseList(S: ProfileState) {
  const { metricDataOf, nameOf, matcherOf, currentOf, speedUnit } = exerciseLookups(S)
  const ids = [...new Set(S.workouts.flatMap((w) => (w.entries || []).map((e) => e.id)))].filter(
    (id): id is string => !!id && (!!EXIDX[id] || nameOf(id) !== id),
  )
  const current = Object.fromEntries(ids.map((id) => [id, currentOf(id)]))
  ids.sort((a, b) => (current[b]?.mx ?? 0) - (current[a]?.mx ?? 0) || nameOf(a).localeCompare(nameOf(b)))
  const label = (id: string) => {
    const known = EXIDX[id]
    const cur = current[id]
    return (
      (known ? exerciseNameText(known) : nameOf(id)) +
      (cur?.mx ? ' · ' + fmtNum(cur.shown ?? cur.mx) + ' ' + cur.unit : '')
    )
  }
  return { ids, options: ids.map((id) => ({ value: id, label: label(id) })), metricDataOf, matcherOf, speedUnit }
}

export type ExerciseList = ReturnType<typeof exerciseList>

/** The chosen exercise (`XS`: its history as it sees it) read once: what it counts, every point, its best. */
export function readExercise(XS: AppState, curEx: string | null, { metricDataOf, speedUnit }: ExerciseList) {
  const xw = XS.workouts || []
  // A completed reps work row is authoritative for strength metrics, even when the parent
  // target also contains timed/cardio work. Entries without reps rows use their selected mode.
  const modeNow = () => {
    if (!curEx) return 'reps'
    for (let i = xw.length - 1; i >= 0; i--) {
      const w = xw[i]
      if (!w) continue
      const data = metricDataOf(w, curEx)
      if (data.mode) return data.mode
      const entries = entriesForExercise(w, curEx)
      for (let j = entries.length - 1; j >= 0; j--) {
        const mode = metricModeForEntry(entries[j])
        if (mode) return mode
      }
    }
    return modeOf({ id: curEx })
  }
  const mode = modeNow()
  const cardio = mode === 'cardio'
  const timed = mode === 'time'
  // A pull-up or a push-up carries no weight, so its "best weight" is 0 — and dropping every
  // zero point left the card reading "No data yet" for exercises with a full history behind
  // them (issue #5). When nothing in an exercise's history was ever loaded, the progress IS
  // the rep count, so plot that. Add a weighted set later and it switches back to weight on
  // its own, which is also the honest reading: that is when load became the thing improving.
  const repsOnly =
    !!curEx && mode === 'reps' && !xw.some((w) => entriesForExercise(w, curEx).some((en) => bestWeightForEntry(en) > 0))
  const metric = (s: SetRow) => (cardio ? toSpeed(s.speed || 0, speedUnit) : timed ? s.sec || 0 : s.w || 0)
  const points: ExPoint[] = []
  let best = 0
  if (curEx)
    for (const w of xw) {
      const data = metricDataOf(w, curEx)
      if (data.mode !== mode) continue
      const sets = data.rows
      const mx =
        mode === 'reps'
          ? repsOnly
            ? Math.max(0, ...sets.map(completedRepsOf))
            : data.best
          : Math.max(0, ...sets.map(metric))
      if (!(mx > 0)) continue
      points.push({ t: Number(w.start), y: mx, d: w.d, sets, target: data.entries.at(-1)?.entry?.target })
      // Weighted work on an assistance machine reads the other way: the smallest load is the
      // best (issue #232). Reps, duration and speed are always "more is better".
      const better = mode === 'reps' && !repsOnly ? betterWeight(curEx, best || mx, mx) : Math.max(best, mx)
      best = best > 0 ? better : mx
    }
  // The set a day's row shows.
  const topSetOf = (sets: SetRow[]) => {
    let top: SetRow | null = null,
      tv = 0
    for (const s of sets) {
      const v = mode === 'reps' ? (repsOnly ? completedRepsOf(s) : s.w || 0) : metric(s)
      if (!(v > 0)) continue
      // Heavier wins; an assistance machine's lighter load wins (betterWeight, #232); on a tie
      // the set with more reps.
      const wins = !top
        ? true
        : v === tv
          ? completedRepsOf(s) > completedRepsOf(top)
          : mode === 'reps' && !repsOnly
            ? betterWeight(curEx ?? '', tv, v) === v
            : v > tv
      if (wins) {
        top = s
        tv = v
      }
    }
    return top || sets[0] || null
  }
  return {
    id: curEx,
    workouts: xw,
    mode,
    repsOnly,
    unit: cardio ? speedLabel(speedUnit) : timed ? 's' : repsOnly ? 'reps' : XS.unit,
    weightUnit: XS.unit,
    speedUnit,
    best,
    /** Effort per point, null where the session has no rating. */
    rir: points.map((p) => avgRir(p.sets)),
    points,
    /** The last five, newest first: the table under the chart. */
    recent: points
      .slice(-5)
      .reverse()
      .map((p) => ({ ...p, top: topSetOf(p.sets) })),
    caption: cardio
      ? 'Top speed per workout'
      : timed
        ? 'Longest hold per workout'
        : repsOnly
          ? 'Most reps in a set per workout'
          : 'Best set weight per workout',
  }
}

export type ExerciseRead = ReturnType<typeof readExercise>
type Kind = Parameters<typeof toScale>[0]

/** The top-set line; its dots carry the effort of the day. */
export const topPoints = (ex: ExerciseRead, kind: Kind, hd: string): ChartPoint[] =>
  ex.points.map((p, i) => {
    const rir = ex.rir[i]
    return {
      t: p.t,
      y: p.y,
      d: p.d,
      // 0 RIR (nothing left) is a full dot, 4+ a faint one; unrated sessions keep the plain line.
      m: rir == null ? null : 1 - Math.min(4, Math.max(0, rir)) / 4,
      note: rir == null ? undefined : hd + ' ' + fmtNum(toScale(kind, rir) ?? 0),
    }
  })

/** Effort on this exercise, per session. */
export const effortPoints = (ex: ExerciseRead, kind: Kind): ChartPoint[] =>
  ex.points.flatMap((p, i) => {
    const y = toScale(kind, ex.rir[i])
    return y == null ? [] : [{ t: p.t, y, d: p.d }]
  })

/** A set without its effort: the day's row shows that as a tag beside it. */
export const withoutEffort = (s: SetRow): SetRow => ({
  ...s,
  rir: undefined,
  rpe: undefined,
  sides: s.sides
    ? { L: { ...s.sides.L, rir: undefined, rpe: undefined }, R: { ...s.sides.R, rir: undefined, rpe: undefined } }
    : s.sides,
})
