/** @jsxImportSource @solidjs/web */
/* ============================ exercise detail ============================ */
// Estimated 1RM for one exercise (issue #18): what the log already implies, plus a calculator
// for a set you have not done, so the number is reachable before there is any history.
// migration-plan.md, B4; was OneRM.tsx. The arithmetic is lib/onerm.ts, unchanged.
import { createMemo, createSignal, Show, untrack } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { exView, profileUnit } from '../../../lib/ex-unit.ts'
import { fmtDate, fmtNum, fmtWeight } from '../../../lib/format.ts'
import { estimate1RM, best1RM, REP_CAP, formulaOf, FORMULA_NAMES } from '../../../lib/onerm.ts'
import Stepper from '../../Stepper.solid.tsx'
import type { Ex } from '../shared/store.ts'

export default function OneRM(props: { ex: Ex }) {
  const S = useStore.select((s) => s.S)
  const st = createMemo(() => exView(S(), props.ex.id))
  const best = createMemo(() => best1RM(st(), props.ex.id))
  // The calculator starts from your best set (or the kept working weight), once.
  const start = untrack(() => {
    const b = best()
    return b ? { w: b.w, r: b.r } : { w: st().exWeights?.[props.ex.id]?.w || 20, r: 5 }
  })
  const [w, setW] = createSignal(start.w)
  const [r, setR] = createSignal(start.r)
  const formula = createMemo(() => formulaOf(st()))
  const est = createMemo(() => estimate1RM(w(), r(), formula()))
  const basis = () => {
    const f = formula()
    return f === 'weighted'
      ? 'A blend of seven formulas: calculated from one set, not a tested max.'
      : `${FORMULA_NAMES[f]} formula: calculated from one set, not a tested max.`
  }
  return (
    <>
      <h4 class="sec">Estimated 1RM</h4>
      <Show when={best()}>
        {(b) => (
          <div class="small" style={{ 'margin-bottom': '8px' }}>
            From your log:{' '}
            <b class="accent">
              {fmtNum(b().est)} {st().unit}
            </b>
            <span class="dim">
              {' '}
              · {`${fmtWeight(b().w, profileUnit(st()))} × ${b().r} on ${fmtDate(b().d ?? '', true)}`}
            </span>
          </div>
        )}
      </Show>
      <div class="row cfgrow" style={{ 'margin-bottom': '10px' }}>
        <Stepper label={`Weight (${st().unit})`} of="Estimated 1RM" value={w()} step={2.5} onChange={setW} />
        <Stepper label="Reps" of="Estimated 1RM" value={r()} step={1} decimal={false} onChange={setR} />
      </div>
      <div class="row between" style={{ 'margin-bottom': '4px' }}>
        <span class="muted small">Estimate</span>
        <b class="accent" style={{ 'font-size': 'var(--fs-title3)' }}>
          {est() === null ? '–' : fmtNum(est() ?? 0) + ' ' + st().unit}
        </b>
      </div>
      <div class="small dim">
        {est() === null ? `Enter a weight and 1–${REP_CAP} reps. Beyond that it’s basically guesswork.` : basis()}
      </div>
    </>
  )
}
