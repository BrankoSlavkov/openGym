import { useMemo } from 'react'
import { fmtNum } from '../../lib/format.ts'
import { relativeSeries } from '../../lib/relative-strength.ts'
import type { AppState, ExerciseMode } from '../../lib/domain-types.ts'

// Progress against body weight: the lift's effective load (body weight included for bodyweight
// and assisted work) as a share of the body weight at the time, so it only rises when you got
// stronger for your size. Both bases are memoised on the same inputs as e1Pts, for the same reason.
// On a top-set basis a bare bodyweight exercise is a flat 100%, so that basis is only offered
// when it actually varies.
export function useRelativeStrength(
  XS: AppState,
  curEx: string | null,
  curMode: ExerciseMode,
  relBasis: string,
  exFrom: number,
) {
  const relE1 = useMemo(
    () => (curEx && curMode === 'reps' ? relativeSeries(XS, curEx, { basis: 'e1rm' }) : []),
    [XS, curEx, curMode],
  )
  const relTop = useMemo(
    () => (curEx && curMode === 'reps' ? relativeSeries(XS, curEx, { basis: 'top' }) : []),
    [XS, curEx, curMode],
  )
  const canRelE1 = relE1.length >= 2 && !relE1.some((p) => p.assisted)
  const canRelTop = relTop.length >= 2 && relTop.some((p) => Math.abs(p.y - (relTop[0]?.y ?? p.y)) > 1e-9)
  const relUsed = relBasis === 'top' ? (canRelTop ? 'top' : 'e1rm') : canRelE1 ? 'e1rm' : 'top'
  const relPts = relUsed === 'top' ? relTop : relE1
  const relChartPts = useMemo(
    () =>
      relPts
        .filter((p) => p.t >= exFrom)
        .map((p) => ({
          t: p.t,
          y: p.y * 100,
          d: p.d,
          note:
            (relUsed === 'e1rm' ? 'Est. 1RM' + ' ' : '') +
            fmtNum(p.load) +
            ' ' +
            XS.unit +
            ' @ ' +
            fmtNum(p.bw) +
            ' ' +
            XS.unit,
        })),
    [relPts, relUsed, exFrom, XS.unit],
  )
  const showRel = canRelE1 || canRelTop
  return { relUsed, relPts, relChartPts, showRel, canRelE1, canRelTop }
}
