import { fmtNum } from '../../lib/format.ts'
import { relativeSeries } from '../../lib/relative-strength.ts'
import type { ChartPoint } from '../../components/line-chart-core.ts'
import type { AppState, ExerciseMode } from '../../lib/domain-types.ts'

type Series = ReturnType<typeof relativeSeries>

// Progress against body weight: the lift's effective load (body weight included for bodyweight
// and assisted work) as a share of the body weight at the time, so it only rises when you got
// stronger for your size.
// On a top-set basis a bare bodyweight exercise is a flat 100%, so that basis is only offered
// when it actually varies.
export function relativeModel(XS: AppState, curEx: string | null, curMode: ExerciseMode) {
  const series = (basis: 'e1rm' | 'top'): Series =>
    curEx && curMode === 'reps' ? relativeSeries(XS, curEx, { basis }) : []
  const e1 = series('e1rm')
  const top = series('top')
  return {
    e1,
    top,
    canE1: e1.length >= 2 && !e1.some((p) => p.assisted),
    canTop: top.length >= 2 && top.some((p) => Math.abs(p.y - (top[0]?.y ?? p.y)) > 1e-9),
    unit: XS.unit,
  }
}

export type Relative = ReturnType<typeof relativeModel>

/** The basis drawn: the picked one, unless only the other can be. */
export const relativeBasis = (rel: Relative, picked: string): 'e1rm' | 'top' =>
  picked === 'top' ? (rel.canTop ? 'top' : 'e1rm') : rel.canE1 ? 'e1rm' : 'top'

export const relativeChart = (points: Series, basis: 'e1rm' | 'top', unit: Relative['unit']): ChartPoint[] =>
  points.map((p) => ({
    t: p.t,
    y: p.y * 100,
    d: p.d,
    note: (basis === 'e1rm' ? 'Est. 1RM ' : '') + `${fmtNum(p.load)} ${unit} @ ${fmtNum(p.bw)} ${unit}`,
  }))
