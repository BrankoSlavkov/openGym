/** @jsxImportSource @solidjs/web */
// Tools (gm-tools, 1.4.5), in Solid (migration-plan.md, C5; was Tools.tsx): the calculators people
// open another app for, filled in from what is already logged (lib/calculators.ts holds the formulas
// and their sources). Nothing typed here is saved except your height, which nothing else in the app
// knows and every body formula needs. Stats → More → Tools. The cards are in tools/.
import { createMemo } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { countedS } from '../lib/counted-log.ts'
import { nav } from '../lib/nav.ts'
import { formulaOf } from '../lib/onerm.ts'
import { lastBW } from '../lib/history.ts'
import { lengthUnitOf } from '../lib/measurements.ts'
import { LB_PER_KG, CM_PER_IN } from '../lib/calculators.ts'
import Icon from '../components/Icon.solid.tsx'
import { latestMeasurement, liftOptions, sameLog, type WeightUnit } from './tools/tools-model.ts'
import PercentCard from './tools/PercentCard.solid.tsx'
import RpeCard from './tools/RpeCard.solid.tsx'
import ScoresCard from './tools/ScoresCard.solid.tsx'
import BodyCard from './tools/BodyCard.solid.tsx'
import PaceCard from './tools/PaceCard.solid.tsx'

export default function Tools() {
  const raw = useStore.select((s) => s.S)
  const S = createMemo(() => countedS(raw()))
  // The same, changed only when something a 1RM is worked out from does (the 1RMs read it).
  const logged = useStore.select((s) => s.S, sameLog)
  const log = createMemo(() => countedS(logged()))
  const unit = createMemo((): WeightUnit => (S().unit === 'lb' ? 'lb' : 'kg'))
  const toKg = (v: number) => (unit() === 'lb' ? v / LB_PER_KG : v)
  const lenUnit = createMemo(() => lengthUnitOf(S()))
  const toCm = (v: number) => (lenUnit() === 'in' ? v * CM_PER_IN : v)
  const fromCm = (v: number) => (lenUnit() === 'in' ? Math.round((v / CM_PER_IN) * 10) / 10 : Math.round(v * 10) / 10)
  const formula = createMemo(() => formulaOf(S()))
  // Lifts with an estimated 1RM, most logged first: the chips of the % table.
  const lifts = createMemo(() => liftOptions(log(), formula()))
  const bwNow = createMemo(() => {
    const w = Number(lastBW(S())?.w)
    return w > 0 ? Math.round(w * 10) / 10 : null
  })
  const latest = (key: Parameters<typeof latestMeasurement>[1]) => latestMeasurement(S(), key)

  return (
    <>
      <div class="hdr">
        <button class="iconbtn" data-back="/stats" onClick={() => nav('/stats')} aria-label="Stats">
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, 'margin-inline-start': '12px' }}>
          <h1>Tools</h1>
          <div class="sub">Calculators, already filled in from your log.</div>
        </div>
      </div>
      <PercentCard S={S} log={log} lifts={lifts} unit={unit()} formula={formula()} />
      <RpeCard S={S} log={log} lifts={lifts} unit={unit()} />
      <ScoresCard S={S} log={log} unit={unit()} toKg={toKg} bwNow={bwNow()} formula={formula()} />
      <BodyCard
        S={S}
        unit={unit()}
        toKg={toKg}
        bwNow={bwNow()}
        lenUnit={lenUnit()}
        toCm={toCm}
        fromCm={fromCm}
        neck={latest('neck')}
        waist={latest('waist')}
        hips={latest('hips')}
        bodyFat={latest('bodyFat')}
      />
      <PaceCard S={S} />
      <div class="small dim tools-foot">Estimates, not a lab. Good for planning, not for arguing.</div>
    </>
  )
}
