/** @jsxImportSource @solidjs/web */
// The plate-loading editor in Solid (migration-plan.md, B3), for the plate-loading sheet: how the
// weight is loaded, the bar or base weight, "No bar", the bar quick picks and Your bars. The React
// one (BarWeightEditor.tsx) stays for the exercise detail and config sheets; the rules and words
// both use are in bar-weight-core.ts, the numbers in lib/plates.ts and lib/bar.ts.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { exView } from '../../../lib/ex-unit.ts'
import { fmtNum } from '../../../lib/format.ts'
import { usesBar, hasBarOverride, isNoBar, barTypeWeight, ownBarDefault } from '../../../lib/bar.ts'
import { loadKindFor, baseWeightFor } from '../../../lib/plates.ts'
import type { LoadKind } from '../../../lib/domain-types.ts'
import type { SlotCfg } from '../../../lib/history.ts'
import Stepper from '../../Stepper.solid.tsx'
import Segmented from '../../ui/Segmented.solid.tsx'
import Toggle from '../../ui/Switch.solid.tsx'
import { Row } from '../../ui/list.solid.tsx'
import { barDefaultsSheet } from '../BarDefaultsSheet.solid.tsx'
import type { Ex } from '../shared/store.ts'
import {
  LOAD_KIND_OPTIONS,
  barChips,
  barNote,
  loadCtx,
  loadKindNote,
  pickBarWeight,
  setBarWeight,
  setLoadKind,
  setNoBar,
} from './bar-weight-core.ts'

export default function BarWeightEditor(props: { ex: Ex; cfg?: SlotCfg | null; extra?: string }) {
  // In the exercise's own unit (#657): a pinned barbell's bar is 45 lb on a kg profile.
  const live = useStore.select((s) => s.S)
  const st = createMemo(() => exView(live(), props.ex.id))
  const bar = createMemo(() => usesBar(props.ex))
  const unit = createMemo(() => st().unit)
  const kind = createMemo(() => loadKindFor(st(), loadCtx(props.ex, props.cfg)))
  const explicit = createMemo(() => hasBarOverride(st(), props.ex.id))
  const noBar = createMemo(() => bar() && isNoBar(st(), props.ex.id))
  // What "default" means for this bar: your bar for the type (Settings > Equipment > Your bars),
  // else the built-in one.
  const def = createMemo(() => barTypeWeight(st(), props.ex.eq || ''))
  const mine = createMemo(() => bar() && ownBarDefault(st(), props.ex.eq || '') !== null)
  const base = createMemo(() => baseWeightFor(st(), props.ex))
  const chips = createMemo(() => barChips(def(), unit()))
  const note = createMemo(() =>
    barNote({ noBar: noBar(), bar: bar(), explicit: explicit(), mine: mine(), def: def(), unit: unit() }),
  )
  return (
    <>
      <Segmented
        class="seg-inline"
        value={kind()}
        onChange={(k: LoadKind) => setLoadKind(props.ex, props.cfg, k)}
        options={LOAD_KIND_OPTIONS}
      />
      <div class="small dim" style={{ margin: '8px 0 12px' }}>
        {loadKindNote(kind())}
      </div>
      <Show when={kind() !== 'none'}>
        <Show when={bar()}>
          <div class="list menu-list" style={{ 'margin-bottom': '6px' }}>
            <Row icon="barbell" title="No bar" subtitle="The weight you log is all plates.">
              <Toggle checked={noBar()} onChange={(on) => setNoBar(props.ex.id, on)} />
            </Row>
          </div>
        </Show>
        <Show when={!noBar()}>
          <div class="row cfgrow" style={{ 'margin-bottom': '6px' }}>
            <Stepper
              label={bar() ? `Bar (${unit()})` : `Base weight (${unit()})`}
              value={base()}
              step={2.5}
              onChange={(v) => setBarWeight(props.ex.id, v)}
            />
          </div>
        </Show>
        <Show when={bar() && !noBar()}>
          <div
            class="chips"
            style={{ 'flex-wrap': 'wrap', overflow: 'visible', 'touch-action': 'auto', 'margin-bottom': '6px' }}
          >
            <For each={chips()}>
              {(w) => (
                <button
                  class={['chip nocap', { on: base() === w }]}
                  aria-pressed={base() === w ? 'true' : 'false'}
                  onClick={() => pickBarWeight(props.ex.id, def(), w)}
                >
                  {fmtNum(w) + ' ' + unit()}
                </button>
              )}
            </For>
          </div>
        </Show>
        <div class="small dim" style={{ 'margin-bottom': bar() ? '10px' : '18px' }}>
          {note()}
          {props.extra ? ' ' + props.extra : ''}
        </div>
        {/* The profile-wide side of it: one bar weight per type, for every exercise without its own. */}
        <Show when={bar()}>
          <div class="list menu-list" style={{ 'margin-bottom': '18px' }}>
            <Row
              icon="barbell"
              title="Your bars"
              subtitle="Set the bar once for every exercise of a type."
              accessory="chevron"
              onClick={() => barDefaultsSheet()}
            />
          </div>
        </Show>
      </Show>
    </>
  )
}
