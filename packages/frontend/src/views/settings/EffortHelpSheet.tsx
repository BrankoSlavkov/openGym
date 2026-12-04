/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { componentStyles } from '../Settings.styles.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { For } from 'solid-js'

// The whole point is that the two scales are one judgement counted from opposite ends, and a
// paragraph is a bad way to say that — the conversion table shows it in one look. Reading down
// a column is the answer to "what do I put here", so the numbers get their own aligned columns.
const EFFORT_ROWS = [
  ['0', '10', 'Nothing left, went to failure'],
  ['1', '9', 'One more rep in the tank'],
  ['2', '8', 'Two more reps'],
  ['3', '7', 'Three more reps'],
  ['4+', '≤6', 'Easy, warm-up territory'],
]
// RIR 2 / RPE 8: the row a working set usually lands on — the anchor the others are read
// against. Not where the stepper starts; + walks up from the bottom of the scale.
const EFFORT_TYPICAL = 2

export function effortHelpSheet() {
  openSolidSheet(() => (
    <>
      <h3>Effort per set</h3>
      <div class="muted small" style={{ 'line-height': '1.5' }}>
        How hard a set was, logged next to weight and reps. Two scales for the same judgement, counted from opposite
        ends.
      </div>
      <div {...sx('efftbl', componentStyles.efftbl)}>
        <div class="r hd">
          <span class="n">RIR</span>
          <span class="n">RPE</span>
          <span class="f">How it felt</span>
        </div>
        <For each={EFFORT_ROWS}>
          {([rir, rpe, feel], i) => (
            <div class={'r' + (i() === EFFORT_TYPICAL ? ' on' : '')}>
              <span class="n">{rir}</span>
              <span class="n">{rpe}</span>
              <span class="f">{feel}</span>
            </div>
          )}
        </For>
      </div>
      <div class="dim small" style={{ 'line-height': '1.5', display: 'grid', gap: '8px' }}>
        <div>
          RIR counts the reps you left in the tank; RPE reads the same effort off a 10-point scale, so RPE ≈ 10 − RIR.
          Pick whichever you already think in.
        </div>
        <div>
          The highlighted row is where most working sets land. Sets you have already logged keep their own scale, and
          nothing else reads the value, so progression and estimated 1RM are unaffected.
        </div>
      </div>
      <div style={{ height: '8px' }} />
    </>
  ))
}
