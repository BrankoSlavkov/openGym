/** @jsxImportSource @solidjs/web */
// The warm-up part of an exercise's settings (#156, #525): where its warm-ups come from, and the
// rows of a block of your own. The rules live in lib/warmup-ramp.ts; this only edits the slot's
// `warmup`, `warmupRows` and the older `warmupSets` count (warmup-config-core.ts).
// migration-plan.md, B7 (was WarmupConfig.tsx).
import { createMemo, Show } from 'solid-js'
import type { AppState, EntryTarget, OwnWarmupRow } from '../lib/domain-types.ts'
import { MAX_PLANNED_WARMUPS, barFloor, isBw, modeOf } from '../lib/history.ts'
import { warmupAutoOf, isCompoundEx, ownRowsOf } from '../lib/warmup-ramp.ts'
import { isAssisted } from '../lib/exercises.ts'
import Stepper from './Stepper.solid.tsx'
import { SelectRow } from './ui/select.solid.tsx'
import OwnWarmupRows from './warmup-config/OwnWarmupRows.solid.tsx'
import {
  type Choice,
  LB_KG,
  previewLine,
  seedRows,
  warmupChoiceOf,
  warmupNote,
  warmupOptions,
  withWarmupChoice,
} from './warmup-config-core.ts'

export default function WarmupConfig(props: {
  st: AppState
  ex: { id: string }
  c: EntryTarget
  setC: (fn: (x: EntryTarget) => EntryTarget) => void
}) {
  const cfg = createMemo(() => ({ ...props.c, id: props.ex.id }))
  const choice = createMemo(() => warmupChoiceOf(props.c))
  const floor = createMemo(() => barFloor(props.st, props.ex.id))
  const bw = createMemo(() => isBw(cfg()))
  const followsAuto = createMemo(() => {
    const setting = warmupAutoOf(props.st)
    return setting === 'all' || (setting === 'compounds' && isCompoundEx(props.ex.id))
  })
  // The work weight the preview is built on: the slot's own, else the confirmed working weight.
  const work = createMemo(() =>
    Number(props.c.weight) > 0 ? Number(props.c.weight) : Number(props.st.exWeights?.[props.ex.id]?.w) || 0,
  )
  const unit = createMemo(() => (props.st.unit === 'lb' ? 'lb' : 'kg'))
  const pick = (v: Choice) => {
    const w = work()
    const seed = seedRows(w, unit() === 'lb' ? w * LB_KG : w, floor(), isCompoundEx(props.ex.id), bw())
    props.setC((x) => withWarmupChoice(x, v, seed))
  }
  const rows = createMemo(() => ownRowsOf(props.c))
  const setRows = (next: OwnWarmupRow[]) => props.setC((x) => ({ ...x, warmup: 'own', warmupRows: next }))
  const options = createMemo(() => warmupOptions(followsAuto() ? 'Default (auto)' : 'Default (none)'))
  const note = createMemo(() => {
    const ch = choice()
    const shown = ch === 'auto' || (ch === 'default' && followsAuto()) || ch === 'own'
    const preview = shown && modeOf(cfg()) === 'reps' ? previewLine(props.st, cfg(), work(), unit()) : null
    return warmupNote({
      preview,
      work: work(),
      unit: unit(),
      choice: ch,
      followsAuto: followsAuto(),
      volume: props.st.volumeWarmups === true,
      assisted: isAssisted(cfg()),
    })
  })
  return (
    <div class="warmup-cfg" style={{ 'margin-bottom': '18px' }}>
      <div class="sect-b" style={{ 'margin-bottom': '6px' }}>
        <SelectRow
          icon="sunrise"
          iconTint="var(--orange)"
          title="Warm-ups"
          value={choice()}
          onChange={pick}
          options={options()}
        />
      </div>
      <Show when={choice() === 'count'}>
        <div class="row cfgrow" style={{ 'margin-bottom': '6px' }}>
          <Stepper
            label="Warm-up sets"
            value={props.c.warmupSets || 1}
            step={1}
            min={1}
            max={MAX_PLANNED_WARMUPS}
            decimal={false}
            onChange={(v) =>
              props.setC((x) => ({
                ...x,
                warmupSets: Math.max(1, Math.min(MAX_PLANNED_WARMUPS, Math.round(v) || 1)),
              }))
            }
          />
        </div>
      </Show>
      <Show when={choice() === 'own'}>
        <OwnWarmupRows rows={rows()} floor={floor()} lowest={floor() > 0 || bw() ? 0 : 5} setRows={setRows} />
      </Show>
      <div class="small dim" style={{ 'margin-top': '6px' }}>
        {note()}
      </div>
    </div>
  )
}
