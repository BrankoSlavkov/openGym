import { useStore } from '../../../store/useStore.ts'
import { exView } from '../../../lib/ex-unit.ts'
import { fmtNum } from '../../../lib/format.ts'
import { usesBar, hasBarOverride, isNoBar, barTypeWeight, ownBarDefault } from '../../../lib/bar.ts'
import { loadKindFor, baseWeightFor } from '../../../lib/plates.ts'
import Stepper from '../../Stepper.tsx'
import { Switch, Segmented, Row } from '../../ui.tsx'
import type { LoadKind } from '../../../lib/domain-types.ts'
import type { SlotCfg } from '../../../lib/history.ts'
import { barDefaultsSheet } from '../solid-sheets-lazy.ts'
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
  setNoBar as storeNoBar,
} from './bar-weight-core.ts'

/* ============================ plate loading ============================ */
// One editor for every place an exercise's loading shows up (exercise detail, exercise config,
// mid-workout sheet). Three things, all per exercise and display-only (lib/plates.ts):
//   • how the weight is loaded — per side of a bar, one stack, or not plate-loaded at all
//     (S.loadKind; absent = derived from the equipment, so most exercises never store it);
//   • the base weight before any plate goes on — the bar (S.barWeights, profile unit, lib/bar.ts;
//     stepping down to 0 clears the override and falls back to the bar type's default), or a
//     sled's / machine's own weight for anything else;
//   • "No bar" for a bar exercise: an explicit 0 (issue #138 — a counterbalanced Smith machine),
//     so the whole total is plates. Distinct from the stepper's 0, which means "default".
// `cfg` is the routine/session config the caller has (its `bodyweight` flag turns a dumbbell
// exercise into "added weight", i.e. a single stack) — the default kind is derived from the
// same thing the workout screen derives it from, so what the editor shows as chosen is what
// the rows do. Without one, the equipment alone decides. The rules and words are in
// bar-weight-core.ts, shared with the Solid editor (BarWeightEditor.solid.tsx, B3).
interface BarWeightEditorProps {
  ex: Ex
  cfg?: SlotCfg | null
  /** A sentence added to the line under the bar. */
  extra?: string
}
export function BarWeightEditor({ ex, cfg, extra }: BarWeightEditorProps) {
  // In the exercise's own unit (#657): a pinned barbell's bar is 45 lb on a kg profile.
  const st = exView(
    useStore((s) => s.S),
    ex.id,
  )
  const bar = usesBar(ex)
  const kind = loadKindFor(st, loadCtx(ex, cfg))
  const explicit = hasBarOverride(st, ex.id)
  const noBar = bar && isNoBar(st, ex.id)
  // What "default" means for this bar: your bar for the type (Settings > Equipment > Your bars),
  // else the built-in one.
  const def = barTypeWeight(st, ex.eq || '')
  const mine = bar && ownBarDefault(st, ex.eq || '') !== null
  const base = baseWeightFor(st, ex)
  const setKind = (k: LoadKind) => setLoadKind(ex, cfg, k)
  const setBar = (v: number | null) => setBarWeight(ex.id, v)
  const pickBar = (v: number) => pickBarWeight(ex.id, def, v)
  const setNoBar = (on: boolean) => storeNoBar(ex.id, on)
  return (
    <>
      <Segmented className="seg-inline" value={kind} onChange={setKind} options={LOAD_KIND_OPTIONS} />
      <div className="small dim" style={{ margin: '8px 0 12px' }}>
        {loadKindNote(kind)}
      </div>
      {kind !== 'none' && (
        <>
          {bar && (
            <div className="list menu-list" style={{ marginBottom: 6 }}>
              <Row icon="barbell" title="No bar" subtitle="The weight you log is all plates.">
                <Switch checked={noBar} onChange={setNoBar} />
              </Row>
            </div>
          )}
          {!noBar && (
            <div className="row cfgrow" style={{ marginBottom: 6 }}>
              <Stepper
                label={bar ? `Bar (${st.unit})` : `Base weight (${st.unit})`}
                value={base}
                step={2.5}
                onChange={setBar}
              />
            </div>
          )}
          {bar && !noBar && (
            <div
              className="chips"
              style={{ flexWrap: 'wrap', overflow: 'visible', touchAction: 'auto', marginBottom: 6 }}
            >
              {barChips(def, st.unit).map((w) => (
                <button
                  key={w}
                  className={'chip nocap' + (base === w ? ' on' : '')}
                  aria-pressed={base === w}
                  onClick={() => pickBar(w)}
                >
                  {fmtNum(w) + ' ' + st.unit}
                </button>
              ))}
            </div>
          )}
          <div className="small dim" style={{ marginBottom: bar ? 10 : 18 }}>
            {barNote({ noBar, bar, explicit, mine, def, unit: st.unit })}
            {extra ? ' ' + extra : ''}
          </div>
          {/* The profile-wide side of it: one bar weight per type, for every exercise without its own. */}
          {bar && (
            <div className="list menu-list" style={{ marginBottom: 18 }}>
              <Row
                icon="barbell"
                title="Your bars"
                subtitle="Set the bar once for every exercise of a type."
                accessory="chevron"
                onClick={() => barDefaultsSheet()}
              />
            </div>
          )}
        </>
      )}
    </>
  )
}
