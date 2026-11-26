// The plate-loading editor's rules and words, shared by the React BarWeightEditor (exercise detail,
// exercise config) and the Solid one (the plate-loading sheet; migration-plan.md, B3). What the
// editor reads and writes (lib/plates.ts, lib/bar.ts) is unchanged; this only keeps one copy of it.
import { storedBar } from '../../../lib/ex-unit.ts'
import { isBodyweightEq } from '../../../lib/exercises.ts'
import { fmtNum } from '../../../lib/format.ts'
import { barPicks } from '../../../lib/bar.ts'
import { withLoadKind, loadKindFor } from '../../../lib/plates.ts'
import type { LoadKind, WeightUnit } from '../../../lib/domain-types.ts'
import type { SlotCfg } from '../../../lib/history.ts'
import { type Ex, update } from '../shared/store.ts'

export const LOAD_KIND_OPTIONS: { value: LoadKind; label: string }[] = [
  { value: 'pairs', label: 'Per side' },
  { value: 'single', label: 'Single stack' },
  { value: 'none', label: 'Off' },
]

/** The routine config with the exercise's id, the way the workout rows read it. */
export const loadCtx = (ex: Ex, cfg?: SlotCfg | null) => ({ ...(cfg || {}), id: ex.id })

// The kinds a pick would only be restating. With a `cfg` there is one: the same default the
// rows derive. Without one the equipment decides — and for body-weight equipment that answer
// ('single', the load being whatever you hang on) is not the one a routine logging the total
// derives ('none', bodyweight: false), so the segment sits lit on a kind the rows do not use
// and the pick that would fix it is the only way to say so: both readings are consulted, and
// it is stored unless it is the default under either. Everything else keeps the plain rule —
// a dumbbell's cfg-less 'none' is what a dumbbell row derives, and storing it would freeze
// 'none' onto the exercise everywhere, override the 'single' an added-weight entry derives,
// and leave no pick that takes the key off again.
export function loadKindDefaults(ex: Ex, cfg?: SlotCfg | null): LoadKind[] {
  const ctx = loadCtx(ex, cfg)
  return cfg
    ? [loadKindFor(null, ctx)]
    : isBodyweightEq(ex.id)
      ? [true, false].map((b) => loadKindFor(null, { id: ex.id, bodyweight: b }))
      : [loadKindFor(null, ctx)]
}

// Picking what the equipment already implies puts the exercise back on it (a stamped null,
// lib/plates.ts), so a later change of the equipment's own default still reaches it.
export const setLoadKind = (ex: Ex, cfg: SlotCfg | null | undefined, k: LoadKind) => {
  const defaults = loadKindDefaults(ex, cfg)
  update((s) => {
    s.loadKind = withLoadKind(s.loadKind, ex.id, defaults.every((d) => d === k) ? null : k)
  })
}

export const setBarWeight = (exId: string, v: number | null) =>
  update((s) => {
    s.barWeights = s.barWeights || {}
    const n = Math.max(0, Math.round((v || 0) * 100) / 100)
    if (n > 0) s.barWeights[exId] = storedBar(s, exId, n)
    else delete s.barWeights[exId]
  })

// A quick pick of the type's own weight takes the override off, so the exercise keeps following
// your bars instead of freezing today's number onto it.
export const pickBarWeight = (exId: string, def: number | null | undefined, v: number) =>
  v === def ? setBarWeight(exId, 0) : setBarWeight(exId, v)

// "No bar" is a stored 0, which is a different thing from no entry at all: a counterbalanced
// Smith carriage weighs nothing in your hands, so the plate math and the drop-set steps must
// start from what you logged (issue #138). Clearing it goes back to the bar type's default.
export const setNoBar = (exId: string, on: boolean) =>
  update((s) => {
    s.barWeights = s.barWeights || {}
    if (on) s.barWeights[exId] = 0
    else delete s.barWeights[exId]
  })

/** The bar quick picks: the type's own weight first, then the usual ones for the unit. */
export const barChips = (def: number | null | undefined, unit: WeightUnit | null | undefined): number[] =>
  [...new Set([def, ...barPicks(unit)])].filter((w): w is number => w != null)

export const loadKindNote = (kind: LoadKind) =>
  kind === 'pairs'
    ? 'Plates split over both sides of a bar.'
    : kind === 'single'
      ? 'One stack: a belt, a landmine, a plate-loaded machine, a sled.'
      : 'No plate line under the sets.'

export interface BarNoteInput {
  noBar: boolean
  bar: boolean
  explicit: boolean
  mine: boolean
  def: number | null | undefined
  unit: string | null | undefined
}

/** The line under the bar (before the caller's `extra`). */
export function barNote(n: BarNoteInput): string {
  const dflt = fmtNum(n.def ?? 0) + ' ' + n.unit
  return n.noBar
    ? `Plates are counted from 0. Turn this off for the default (${dflt}).`
    : n.bar
      ? n.explicit
        ? `Set to 0 to go back to the default (${dflt}).`
        : n.mine
          ? 'Your bar for this type, set in Your bars.'
          : 'Default for this bar type.'
      : 'The machine or sled itself, before any plate goes on. 0 if it is all plates.'
}
