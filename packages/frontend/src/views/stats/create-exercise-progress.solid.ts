/** @jsxImportSource @solidjs/web */
// The Exercise progress card's state: what was picked, and a memo per step of the reading, so a
// pick, a range or an edit only works out what reads it (migration-plan.md, D5b). The reading
// itself is exercise-progress-model.ts, per-set-model.ts and relative-strength-model.ts.
import { createMemo, createSignal, type Accessor } from 'solid-js'
import { fmtNum } from '../../lib/format.ts'
import { e1rmSeries, best1RM, formulaOf } from '../../lib/onerm.ts'
import { maxRepsSeries } from '../../lib/pyramid.ts'
import { displayScale, scaleName } from '../../lib/effort.ts'
import { exView } from '../../lib/ex-unit.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import { createDepsMemo } from '../../solid/create-deps-memo.ts'
import type { LineChartProps } from '../../components/LineChart.solid.tsx'
import type { ProfileState } from '../../store/useStore.ts'
import { effortPoints, exerciseList, readExercise, topPoints } from './exercise-progress-model.ts'
import { perSetInRange, perSetModel } from './per-set-model.ts'
import { relativeBasis, relativeChart, relativeModel } from './relative-strength-model.ts'
import { rangeStart } from './shared.ts'
import { STATS_FIELDS } from './stats-fields.ts'

export type ExMetric = 'top' | 'sets' | 'e1rm' | 'effort' | 'max' | 'bodyweight'

export function createExerciseProgress(profile: Accessor<ProfileState>, effortOn: Accessor<boolean>) {
  const [exId, setExId] = createSignal<string | null>(null)
  const [picked, setPicked] = createSignal('top')
  // What the Body weight view measures the lift by: 'e1rm' (default) or the heaviest set.
  const [relPicked, setRelPicked] = createSignal('e1rm')
  // Exercise progress over a date range (issue #511), All by default. Only the chart follows it:
  // "Best:" and the recent sessions under it stay all-time.
  const [range, setRange] = createSignal(0)
  const pickMetric = (v: string) => {
    if (v.startsWith('bw-')) {
      setRelPicked(v.slice(3))
      setPicked('bodyweight')
    } else setPicked(v)
  }

  const S = createProfileView(profile, STATS_FIELDS.lift)
  const scaleS = createProfileView(profile, STATS_FIELDS.scale)
  const weighedS = createProfileView(profile, STATS_FIELDS.relative)
  const from = createMemo(() => rangeStart(range()))
  const inRange = <P extends { t: number }>(points: readonly P[]) => {
    const start = from()
    return points.filter((p) => p.t >= start)
  }
  const kind = createMemo(() => displayScale(scaleS()))
  const hd = () => scaleName(kind())

  const list = createMemo(() => exerciseList(S()))
  const curEx = createMemo(() => {
    const id = exId()
    const ids = list().ids
    return id && ids.includes(id) ? id : ids[0] || null
  })
  // The chosen exercise is charted in its own weight unit when it has one (#657, lib/ex-unit.ts):
  // its history read as it sees it. The tiles and totals above stay in the profile's unit.
  const XS = createMemo(() => exView(S(), curEx()))
  const ex = createMemo(() => readExercise(XS(), curEx(), list()))
  // Estimated 1RM (issue #18): only reps training produces one, so cardio and timed work simply
  // have no points and the choice stays hidden.
  const e1 = createDepsMemo(
    () => [XS(), ex()],
    () => {
      const { id, mode } = ex()
      if (!id || mode !== 'reps') return { points: [], best: null }
      return {
        points: e1rmSeries(XS(), id).map((p) => ({ t: p.t, y: p.y, d: p.d })),
        best: best1RM(XS(), id),
      }
    },
  )
  // Pyramid sets' Max sets: the most reps in one, per workout — the point of a Max set is seeing
  // that number climb, which the top-set weight line does not show.
  const max = createMemo(() => {
    const { id, mode, workouts, weightUnit } = ex()
    return id && mode === 'reps'
      ? maxRepsSeries(workouts, id).map((p) => ({
          t: p.t,
          y: p.y,
          d: p.d,
          note: p.w > 0 ? fmtNum(p.w) + ' ' + weightUnit : undefined,
        }))
      : []
  })
  const maxBest = createMemo(() => Math.max(0, ...max().map((p) => p.y)))
  const perSet = createMemo(() => {
    const { id, mode, workouts, repsOnly } = ex()
    return perSetModel(workouts, id, mode, repsOnly, formulaOf(S()))
  })
  const perSetChart = createMemo(() => {
    const p = perSet()
    return p && perSetInRange(p, from())
  })
  const rel = createMemo(() => relativeModel(exView(weighedS(), curEx()), curEx(), ex().mode))
  const relBasis = createMemo(() => relativeBasis(rel(), relPicked()))
  const relInRange = createMemo(() => inRange(relBasis() === 'top' ? rel().top : rel().e1))
  const relBest = createMemo(() => Math.max(0, ...(relBasis() === 'top' ? rel().top : rel().e1).map((p) => p.y * 100)))
  // Effort rides on the top-set curve as well as having a curve of its own, because the two only
  // mean something together: the same weight moved with more left in the tank is progress a
  // weight-only chart draws as a flat line.
  const showEffort = createMemo(() => effortOn() && ex().rir.filter((v) => v != null).length >= 3)

  const offered = createMemo<Record<ExMetric, boolean>>(() => ({
    top: true,
    sets: !!perSet(),
    e1rm: e1().points.length > 0,
    effort: showEffort(),
    max: max().length > 0,
    bodyweight: rel().canE1 || rel().canTop,
  }))
  // The picked chart while this exercise has it, else the top set.
  const metric = createMemo<ExMetric>(() => {
    const p = picked() as ExMetric
    return offered()[p] ? p : 'top'
  })
  const relBoth = () => rel().canE1 && rel().canTop
  // The chart menu (stats redesign): one row that opens a sheet, the body weight basis two entries of it.
  const options = createMemo(() => {
    const has = offered()
    const out = [{ value: 'top', label: 'Top set' }]
    if (has.sets) out.push({ value: 'sets', label: 'Per set' })
    if (has.e1rm) out.push({ value: 'e1rm', label: 'Est. 1RM' })
    if (has.effort) out.push({ value: 'effort', label: 'Effort' })
    if (has.max) out.push({ value: 'max', label: 'Max reps' })
    if (relBoth())
      out.push({ value: 'bw-e1rm', label: 'Bodyweight · Est. 1RM' }, { value: 'bw-top', label: 'Bodyweight · Top set' })
    else if (has.bodyweight) out.push({ value: 'bodyweight', label: 'Bodyweight' })
    return out
  })
  const option = () => (metric() === 'bodyweight' && relBoth() ? 'bw-' + relBasis() : metric())

  const chart = createMemo((): LineChartProps & { points: NonNullable<LineChartProps['points']> } => {
    switch (metric()) {
      case 'sets':
        return {
          points: perSetChart()?.anchors ?? [],
          series: perSetChart()?.series,
          unit: perSet()?.metric === 'reps' ? 'reps' : ex().weightUnit,
        }
      case 'bodyweight':
        return { points: relativeChart(relInRange(), relBasis(), rel().unit), unit: '% BW' }
      case 'max':
        return { points: inRange(max().flatMap((p) => (p.t == null ? [] : [{ ...p, t: p.t }]))), unit: 'reps' }
      case 'effort':
        return {
          points: inRange(effortPoints(ex(), kind())),
          unit: hd(),
          color: 'var(--gold-ink)',
          invert: kind() === 'rir',
          yHint: { hi: 'Harder' },
          tickPrefix: hd() + ' ',
        }
      case 'e1rm':
        return { points: inRange(e1().points), unit: ex().unit }
      default:
        return { points: inRange(topPoints(ex(), kind(), hd())), unit: ex().unit }
    }
  })
  // A line needs two workouts. A range that holds fewer says so, instead of a lone dot or an empty box.
  const tooShort = createMemo(() => range() !== 0 && chart().points.length < 2)

  return {
    list,
    curEx,
    setExId,
    range,
    setRange,
    kind,
    hd,
    ex,
    metric,
    options,
    option,
    pickMetric,
    chart,
    tooShort,
    e1Best: () => e1().best,
    maxBest,
    perSet,
    perSetChart,
    relBasis,
    relInRange,
    relBest,
    showEffort,
  }
}

/** Everything the Exercise progress card draws. */
export type ExerciseProgress = ReturnType<typeof createExerciseProgress>
