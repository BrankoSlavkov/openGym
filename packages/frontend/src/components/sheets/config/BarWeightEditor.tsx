import { useStore } from '../../../store/useStore.ts'
import { exView, storedBar } from '../../../lib/ex-unit.ts'
import { isBodyweightEq } from '../../../lib/exercises.ts'
import { fmtNum } from '../../../lib/format.ts'
import { usesBar, hasBarOverride, isNoBar, barTypeWeight, ownBarDefault, barPicks } from '../../../lib/bar.ts'
import { withLoadKind, loadKindFor, baseWeightFor } from '../../../lib/plates.ts'
import Stepper from '../../Stepper.tsx'
import { Switch, Segmented, Row } from '../../ui.tsx'
import type { LoadKind } from '../../../lib/domain-types.ts'
import type { SlotCfg } from '../../../lib/history.ts'
import { barDefaultsSheet } from '../solid-sheets-lazy.ts'
import { type Ex, update } from '../shared/store.ts'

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
// the rows do. Without one, the equipment alone decides.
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
  const ctx = { ...(cfg || {}), id: ex.id }
  const kind = loadKindFor(st, ctx)
  const explicit = hasBarOverride(st, ex.id)
  const noBar = bar && isNoBar(st, ex.id)
  // What "default" means for this bar: your bar for the type (Settings > Equipment > Your bars),
  // else the built-in one.
  const def = barTypeWeight(st, ex.eq || '')
  const mine = bar && ownBarDefault(st, ex.eq || '') !== null
  const base = baseWeightFor(st, ex)
  // The kinds a pick would only be restating. With a `cfg` there is one: the same default the
  // rows derive. Without one the equipment decides — and for body-weight equipment that answer
  // ('single', the load being whatever you hang on) is not the one a routine logging the total
  // derives ('none', bodyweight: false), so the segment sits lit on a kind the rows do not use
  // and the pick that would fix it is the only way to say so: both readings are consulted, and
  // it is stored unless it is the default under either. Everything else keeps the plain rule —
  // a dumbbell's cfg-less 'none' is what a dumbbell row derives, and storing it would freeze
  // 'none' onto the exercise everywhere, override the 'single' an added-weight entry derives,
  // and leave no pick that takes the key off again.
  const defaults = cfg
    ? [loadKindFor(null, ctx)]
    : isBodyweightEq(ex.id)
      ? [true, false].map((b) => loadKindFor(null, { id: ex.id, bodyweight: b }))
      : [loadKindFor(null, ctx)]
  // Picking what the equipment already implies puts the exercise back on it (a stamped null,
  // lib/plates.ts), so a later change of the equipment's own default still reaches it.
  const setKind = (k: LoadKind) =>
    update((s) => {
      s.loadKind = withLoadKind(s.loadKind, ex.id, defaults.every((d) => d === k) ? null : k)
    })
  const setBar = (v: number | null) =>
    update((s) => {
      s.barWeights = s.barWeights || {}
      const n = Math.max(0, Math.round((v || 0) * 100) / 100)
      if (n > 0) s.barWeights[ex.id] = storedBar(s, ex.id, n)
      else delete s.barWeights[ex.id]
    })
  // A quick pick of the type's own weight takes the override off, so the exercise keeps following
  // your bars instead of freezing today's number onto it.
  const pickBar = (v: number) => (v === def ? setBar(0) : setBar(v))
  // "No bar" is a stored 0, which is a different thing from no entry at all: a counterbalanced
  // Smith carriage weighs nothing in your hands, so the plate math and the drop-set steps must
  // start from what you logged (issue #138). Clearing it goes back to the bar type's default.
  const setNoBar = (on: boolean) =>
    update((s) => {
      s.barWeights = s.barWeights || {}
      if (on) s.barWeights[ex.id] = 0
      else delete s.barWeights[ex.id]
    })
  return (
    <>
      <Segmented
        className="seg-inline"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'pairs', label: 'Per side' },
          { value: 'single', label: 'Single stack' },
          { value: 'none', label: 'Off' },
        ]}
      />
      <div className="small dim" style={{ margin: '8px 0 12px' }}>
        {kind === 'pairs'
          ? 'Plates split over both sides of a bar.'
          : kind === 'single'
            ? 'One stack: a belt, a landmine, a plate-loaded machine, a sled.'
            : 'No plate line under the sets.'}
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
              {[...new Set([def, ...barPicks(st.unit)])]
                .filter((w): w is number => w != null)
                .map((w) => (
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
            {noBar
              ? `Plates are counted from 0. Turn this off for the default (${fmtNum(def ?? 0) + ' ' + st.unit}).`
              : bar
                ? explicit
                  ? `Set to 0 to go back to the default (${fmtNum(def ?? 0) + ' ' + st.unit}).`
                  : mine
                    ? 'Your bar for this type, set in Your bars.'
                    : 'Default for this bar type.'
                : 'The machine or sled itself, before any plate goes on. 0 if it is all plates.'}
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
