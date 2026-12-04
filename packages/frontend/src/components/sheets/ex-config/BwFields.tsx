/** @jsxImportSource @solidjs/web */
// Bodyweight work's numbers on the exercise config sheet (migration-plan.md, B7): the added load (a
// belt), and the rep ceiling, which only means something when there is no load to add instead. A
// stepper is too wide to sit in a list row next to a label, so each gets a full-width row with its
// explanation underneath.
import { Show } from 'solid-js'
import { MAX_BW_SETS } from '../../../lib/progression.ts'
import Stepper from '../../Stepper.solid.tsx'
import type { ExConfigModel } from './create-ex-config.solid.ts'

export default function BwFields(props: { m: ExConfigModel }) {
  const m = props.m
  const ceiling = () => m.mode() === 'reps' && !((m.c().weight ?? 0) > 0)
  return (
    <>
      <div class="row cfgrow" style={{ 'margin-bottom': '8px' }}>
        <Stepper
          label={`Added (${m.st().unit})`}
          value={m.c().weight || 0}
          step={2.5}
          onChange={(v) => m.setC((x) => ({ ...x, weight: v }))}
        />
      </div>
      <div class="small dim" style={{ 'margin-bottom': '18px' }}>
        For dips or pull-ups with a belt. Progression then follows the weight.
      </div>
      <Show when={ceiling()}>
        <div class="row cfgrow" style={{ 'margin-bottom': '18px' }}>
          <Stepper
            label="Top of the range"
            value={m.c().repsMax || 0}
            step={1}
            decimal={false}
            onChange={(v) => m.setC((x) => ({ ...x, repsMax: v }))}
          />
        </div>
        <div class="small dim" style={{ 'margin-top': '-10px', 'margin-bottom': '18px' }}>
          {(m.c().repsMax ?? 0) > 0
            ? `Reps climb to ${m.c().repsMax}, then a set is added and the reps start over. At ${MAX_BW_SETS} sets it asks you to add weight instead.`
            : 'Reps climb by one whenever every set was clean. Set a ceiling to add sets instead of reps forever.'}
        </div>
      </Show>
    </>
  )
}
