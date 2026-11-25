// The Exercise progress card's figures (moved out of views/Stats.tsx): which exercises have a
// history, the chosen one's points for every chart, its best and its last sessions.
import { useMemo } from 'react'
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
import { e1rmSeries, best1RM, formulaOf } from '../../lib/onerm.ts'
import { maxRepsSeries } from '../../lib/pyramid.ts'
import { displayScale, scaleName, toScale, avgRir } from '../../lib/effort.ts'
import { exView } from '../../lib/ex-unit.ts'
import { rangeStart } from './shared.ts'
import { exerciseLookups } from './exercise-lookups.ts'
import { usePerSet } from './use-per-set.ts'
import { useRelativeStrength } from './use-relative-strength.ts'
import type { SetRow } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'
import type { ChartPoint } from '../../components/LineChart.tsx'
import type { ExPoint } from './shared.ts'

/** What the card picked: the exercise, the chart, the body weight basis and the date range. */
interface ExerciseProgressPicks {
  exId: string | null
  exMetric: string
  relBasis: string
  exRange: number
  effortOn: boolean
}

export function useExerciseProgress(
  S: ProfileState,
  { exId, exMetric, relBasis, exRange, effortOn }: ExerciseProgressPicks,
) {
  const exFrom = useMemo(() => rangeStart(exRange), [exRange])
  const inExRange = (p: { t: number }) => p.t >= exFrom
  const kind = displayScale(S)
  const hd = scaleName(kind)
  const workouts = S.workouts
  const { metricDataOf, nameOf, matcherOf, currentOf, speedUnit } = exerciseLookups(S)
  const exHist = [...new Set(workouts.flatMap((w) => (w.entries || []).map((e) => e.id)))].filter(
    (id): id is string => !!id && (!!EXIDX[id] || nameOf(id) !== id),
  )
  const exCurrent = Object.fromEntries(exHist.map((id) => [id, currentOf(id)]))
  exHist.sort((a, b) => (exCurrent[b]?.mx ?? 0) - (exCurrent[a]?.mx ?? 0) || nameOf(a).localeCompare(nameOf(b)))
  const curEx = exId && exHist.includes(exId) ? exId : exHist[0] || null
  const exOptionLabel = (id: string) => {
    const known = EXIDX[id]
    const cur = exCurrent[id]
    return (
      (known ? exerciseNameText(known) : nameOf(id)) +
      (cur?.mx ? ' · ' + fmtNum(cur.shown ?? cur.mx) + ' ' + cur.unit : '')
    )
  }
  // A completed reps work row is authoritative for strength metrics, even when the parent
  // target also contains timed/cardio work. Entries without reps rows use their selected mode.
  // The chosen exercise is charted in its own weight unit when it has one (#657, lib/ex-unit.js):
  // its history read as it sees it. The tiles and totals above stay in the profile's unit.
  const XS = exView(S, curEx)
  const xw = XS.workouts || []
  const curMode = curEx
    ? (() => {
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
      })()
    : 'reps'
  const curCardio = curMode === 'cardio'
  const curTimed = curMode === 'time'
  // A pull-up or a push-up carries no weight, so its "best weight" is 0 — and dropping every
  // zero point left the card reading "No data yet" for exercises with a full history behind
  // them (issue #5). When nothing in an exercise's history was ever loaded, the progress IS
  // the rep count, so plot that. Add a weighted set later and it switches back to weight on
  // its own, which is also the honest reading: that is when load became the thing improving.
  const repsOnly =
    curEx &&
    curMode === 'reps' &&
    !xw.some((w) => entriesForExercise(w, curEx).some((en) => bestWeightForEntry(en) > 0))
  const metric = (s: SetRow) => (curCardio ? toSpeed(s.speed || 0, speedUnit) : curTimed ? s.sec || 0 : s.w || 0)
  const exUnit = curCardio ? speedLabel(speedUnit) : curTimed ? 's' : repsOnly ? 'reps' : XS.unit
  let exPts: ExPoint[] = [],
    exList: ExPoint[] = [],
    exBest = 0
  if (curEx) {
    xw.forEach((w) => {
      const data = metricDataOf(w, curEx)
      if (data.mode === curMode) {
        const doneSets = data.rows
        const representative = data.entries.at(-1)?.entry
        const mx =
          curMode === 'reps'
            ? repsOnly
              ? Math.max(0, ...doneSets.map(completedRepsOf))
              : data.best
            : Math.max(0, ...doneSets.map(metric))
        if (mx > 0) {
          exPts.push({ t: Number(w.start), y: mx, d: w.d, sets: doneSets, target: representative?.target })
          // Weighted work on an assistance machine reads the other way: the smallest load is the
          // best (issue #232). Reps, duration and speed are always "more is better".
          const better = curMode === 'reps' && !repsOnly ? betterWeight(curEx, exBest || mx, mx) : Math.max(exBest, mx)
          exBest = exBest > 0 ? better : mx
        }
      }
    })
    exList = exPts.slice(-5).reverse()
  }
  // Estimated 1RM (issue #18) — only reps-mode training produces one, so cardio and timed
  // work simply have no points and the toggle stays hidden.
  // Both memoised on the same inputs, and it has to start at e1rmSeries: LineChart clears its
  // hover whenever `points` changes identity, so a chart array rebuilt on every render made the
  // tooltip vanish under your finger the moment anything else on this screen re-rendered.
  // Memoising only the .map() would not have helped — its dependency was itself rebuilt each time.
  const e1Pts = useMemo(() => (curEx && curMode === 'reps' ? e1rmSeries(XS, curEx) : []), [XS, curEx, curMode])
  const e1ChartPts = useMemo(
    () => e1Pts.filter((p) => p.t >= exFrom).map((p) => ({ t: p.t, y: p.y, d: p.d })),
    [e1Pts, exFrom],
  )
  const e1Best = curEx && curMode === 'reps' ? best1RM(XS, curEx) : null
  const showE1 = e1Pts.length > 0
  // Effort on this exercise, per session. It rides on the top-set curve as well as having a
  // curve of its own, because the two only mean something together: the same weight moved
  // with more left in the tank is progress a weight-only chart draws as a flat line.
  const exRir = exPts.map((p) => avgRir(p.sets))
  const showEff = effortOn && exRir.filter((v) => v != null).length >= 3
  const effPts: ChartPoint[] = exPts.flatMap((p, i) => {
    const y = toScale(kind, exRir[i])
    return y == null || !inExRange(p) ? [] : [{ t: p.t, y, d: p.d }]
  })
  // Pyramid sets' Max sets: the most reps in one, per workout — the point of a Max set is seeing
  // that number climb, which the top-set weight line does not show.
  const maxPts = useMemo(
    () =>
      curEx && curMode === 'reps'
        ? maxRepsSeries(xw, curEx).map((p) => ({
            t: p.t,
            y: p.y,
            d: p.d,
            note: p.w > 0 ? fmtNum(p.w) + ' ' + XS.unit : undefined,
          }))
        : [],
    [xw, curEx, curMode, XS.unit],
  )
  const showMax = maxPts.length > 0
  const maxBest = showMax ? Math.max(...maxPts.map((p) => p.y)) : 0
  const maxChartPts = useMemo(
    () => maxPts.flatMap((p) => (p.t != null && p.t >= exFrom ? [{ ...p, t: p.t }] : [])),
    [maxPts, exFrom],
  )
  // Per set (issue #145): one line per set number, to see which set you drop off on — often not
  // the last. Offered once two sessions are logged and one of them has two sets or more.
  // Memoised like e1Pts: LineChart drops its hover whenever `points` changes identity.
  // Loaded work is drawn as each set's estimated 1RM, so straight sets at one weight still part
  // where reps were lost. Reps instead for unloaded work, an assistance machine (where a 1RM
  // reads backwards), or a history of sets all past the estimate's rep cap.
  const oneRmFormula = formulaOf(S)
  const { perSet, perSetChart } = usePerSet(xw, curEx, curMode, repsOnly, oneRmFormula, exFrom)
  const { relUsed, relPts, relChartPts, showRel, canRelE1, canRelTop } = useRelativeStrength(
    XS,
    curEx,
    curMode,
    relBasis,
    exFrom,
  )
  const onRel = showRel && exMetric === 'bodyweight'
  const onSets = !!perSet && exMetric === 'sets'
  const onE1 = showE1 && exMetric === 'e1rm'
  const onEff = showEff && exMetric === 'effort'
  const onMax = showMax && exMetric === 'max'
  const topPts: ChartPoint[] = exPts
    .map((p, i) => {
      const rir = exRir[i]
      return {
        t: p.t,
        y: p.y,
        d: p.d,
        // 0 RIR (nothing left) is a full dot, 4+ a faint one; unrated sessions keep the plain line.
        m: rir == null ? null : 1 - Math.min(4, Math.max(0, rir)) / 4,
        note: rir == null ? undefined : hd + ' ' + fmtNum(toScale(kind, rir) ?? 0),
      }
    })
    .filter(inExRange)
  const chartPts: ChartPoint[] = onSets
    ? (perSetChart?.anchors ?? [])
    : onRel
      ? relChartPts
      : onMax
        ? maxChartPts
        : onEff
          ? effPts
          : onE1
            ? e1ChartPts
            : topPts
  // A line needs two workouts. A range that holds fewer says so, instead of a lone dot or an empty box.
  const rangeTooShort = exRange !== 0 && chartPts.length < 2
  // The chart menu (stats redesign): the metrics were a segmented control of five or six options
  // that ran past the card ("Bod…") with a second one under it for the body weight basis. Now it is
  // one row that opens a sheet, and the basis is two entries of the same list.
  const relBoth = canRelE1 && canRelTop
  const exOpts = [{ value: 'top', label: 'Top set' }]
  if (perSet) exOpts.push({ value: 'sets', label: 'Per set' })
  if (showE1) exOpts.push({ value: 'e1rm', label: 'Est. 1RM' })
  if (showEff) exOpts.push({ value: 'effort', label: 'Effort' })
  if (showMax) exOpts.push({ value: 'max', label: 'Max reps' })
  if (relBoth)
    exOpts.push(
      { value: 'bw-e1rm', label: 'Bodyweight' + ' · ' + 'Est. 1RM' },
      { value: 'bw-top', label: 'Bodyweight' + ' · ' + 'Top set' },
    )
  else if (showRel) exOpts.push({ value: 'bodyweight', label: 'Bodyweight' })
  const exMetricValue = onRel
    ? relBoth
      ? 'bw-' + relUsed
      : 'bodyweight'
    : onMax
      ? 'max'
      : onEff
        ? 'effort'
        : onE1
          ? 'e1rm'
          : onSets
            ? 'sets'
            : 'top'
  // The table under the chart: one row a day, its top set, effort as a small tag beside it
  // instead of "(RIR 3)" after every set (it wrapped on every row). The whole session is a tap
  // away in the exercise's history sheet.
  const strip = (s: SetRow): SetRow => ({
    ...s,
    rir: undefined,
    rpe: undefined,
    sides: s.sides
      ? { L: { ...s.sides.L, rir: undefined, rpe: undefined }, R: { ...s.sides.R, rir: undefined, rpe: undefined } }
      : s.sides,
  })
  const topSetOf = (sets: SetRow[]) => {
    let best: SetRow | null = null,
      bv = 0
    for (const s of sets) {
      const v = curMode === 'reps' ? (repsOnly ? completedRepsOf(s) : s.w || 0) : metric(s)
      if (!(v > 0)) continue
      // Heavier wins; an assistance machine's lighter load wins (betterWeight, #232); on a tie
      // the set with more reps.
      const wins = !best
        ? true
        : v === bv
          ? completedRepsOf(s) > completedRepsOf(best)
          : curMode === 'reps' && !repsOnly
            ? betterWeight(curEx ?? '', bv, v) === v
            : v > bv
      if (wins) {
        best = s
        bv = v
      }
    }
    return best || sets[0] || null
  }
  const exLegend = onSets && !rangeTooShort && !!perSetChart && perSetChart.ns.length > 0
  return {
    kind,
    hd,
    exFrom,
    exHist,
    curEx,
    exOptionLabel,
    matcherOf,
    XS,
    curCardio,
    curTimed,
    repsOnly,
    exUnit,
    exBest,
    exList,
    e1Best,
    showEff,
    effPts,
    maxBest,
    maxChartPts,
    perSet,
    perSetChart,
    relUsed,
    relPts,
    relChartPts,
    onRel,
    onSets,
    onE1,
    onEff,
    onMax,
    chartPts,
    rangeTooShort,
    exOpts,
    exMetricValue,
    strip,
    topSetOf,
    speedUnit,
    exLegend,
  }
}

/** Everything the Exercise progress card draws. */
export type ExerciseProgress = ReturnType<typeof useExerciseProgress>
