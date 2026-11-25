import { useState } from 'react'
import { useStore } from '../../../store/useStore.ts'
import { exView, profileUnit } from '../../../lib/ex-unit.ts'
import { fmtDate, fmtNum, fmtWeight } from '../../../lib/format.ts'
import Stepper from '../../Stepper.tsx'
import { estimate1RM, best1RM, REP_CAP, formulaOf, FORMULA_NAMES } from '../../../lib/onerm.ts'
import type { Ex } from '../shared/store.ts'

/* ============================ exercise detail ============================ */
// Estimated 1RM for one exercise (issue #18): what the log already implies, plus a calculator
// for a set you have not done — so the number is reachable before there is any history.
export function OneRM({ ex }: { ex: Ex }) {
  const st = exView(
    useStore((s) => s.S),
    ex.id,
  )
  const best = best1RM(st, ex.id)
  const [w, setW] = useState(best ? best.w : st.exWeights?.[ex.id]?.w || 20)
  const [r, setR] = useState(best ? best.r : 5)
  const formula = formulaOf(st)
  const est = estimate1RM(w, r, formula)
  return (
    <>
      <h4 className="sec">Estimated 1RM</h4>
      {best && (
        <div className="small" style={{ marginBottom: 8 }}>
          From your log:{' '}
          <b className="accent">
            {fmtNum(best.est)} {st.unit}
          </b>
          <span className="dim">
            {' '}
            · {`${fmtWeight(best.w, profileUnit(st))} × ${best.r} on ${fmtDate(best.d ?? '', true)}`}
          </span>
        </div>
      )}
      <div className="row cfgrow" style={{ marginBottom: 10 }}>
        <Stepper label={`Weight (${st.unit})`} of="Estimated 1RM" value={w} step={2.5} onChange={setW} />
        <Stepper label="Reps" of="Estimated 1RM" value={r} step={1} decimal={false} onChange={setR} />
      </div>
      <div className="row between" style={{ marginBottom: 4 }}>
        <span className="muted small">Estimate</span>
        <b className="accent" style={{ fontSize: 'var(--fs-title3)' }}>
          {est === null ? '–' : fmtNum(est) + ' ' + st.unit}
        </b>
      </div>
      <div className="small dim">
        {est === null
          ? `Enter a weight and 1–${REP_CAP} reps. Beyond that it’s basically guesswork.`
          : formula === 'weighted'
            ? 'A blend of seven formulas: calculated from one set, not a tested max.'
            : `${FORMULA_NAMES[formula]} formula: calculated from one set, not a tested max.`}
      </div>
    </>
  )
}
