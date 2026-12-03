import type { AppState, EntryTarget } from '../../lib/domain-types.ts'
import type { LiveEntry } from '../workout-block-types.ts'
import { exOr } from '../../lib/exercises.ts'
import { usesBar } from '../../lib/bar.ts'
import { loadKindFor, baseWeightFor, inventoryFor, rowLoad, type RowLoad } from '../../lib/plates.ts'
import { modeOf } from '../../lib/history.ts'
import { fmtNum } from '../../lib/format.ts'
import { dropsOf, isSideSet } from '../../lib/workout-model.ts'

// Plate loading for one exercise block (ExerciseBlock.solid.tsx): the stack each row and drop takes.
export function blockPlates({
  S,
  entry,
  ex,
  cfg,
  mode,
  editing,
  perSide,
}: {
  S: AppState
  entry: LiveEntry
  ex: ReturnType<typeof exOr>
  cfg: EntryTarget & { id: string }
  mode: ReturnType<typeof modeOf>
  editing: boolean
  perSide: boolean
}) {
  // Plate loading, per set row (lib/plates.js): which plates make THIS row's weight, from the
  // plates you own. 'pairs' splits what is beyond the bar per side, 'single' is one stack (a
  // belt, a sled), 'none' shows nothing. A unilateral row logs each side's own weight; a bar is
  // the same bar for both legs, so the line uses the sides' weight while they agree (or only one
  // side has a number yet) and stays away once they differ. Only reps mode has a weight to load,
  // and a saved workout being corrected (#203) has nothing left to load, so its rows stay bare.
  // The rows and their drop-set sub-rows form one sequence in the order the bar sees them, keyed
  // `i` for a set and `i:dN` for its N-th drop; a rest-pause burst keeps the set's weight, so it
  // is not in the sequence.
  const plateLoading = mode === 'reps' && !editing
  const loadKind = plateLoading ? loadKindFor(S, cfg) : 'none'
  const base = baseWeightFor(S, entry.id)
  const loadSeq =
    loadKind === 'none'
      ? []
      : (() => {
          const inv = inventoryFor(S)
          const out: { key: string; load: RowLoad | null }[] = []
          entry.sets.forEach((s, i) => {
            let w = s.w
            if (perSide && isSideSet(s)) {
              const L = s.sides.L?.w || 0,
                R = s.sides.R?.w || 0
              if (L && R && L !== R) return
              w = L || R
            }
            out.push({ key: String(i), load: rowLoad(loadKind, w, base, inv) })
            dropsOf(s).forEach((d, di) => out.push({ key: i + ':d' + di, load: rowLoad(loadKind, d.w, base, inv) }))
          })
          return out
        })()
  // Only a bar is named as one: a plate-loaded machine set to per side with its own weight is
  // not a "Bar 50 lb".
  const loadSummary =
    loadKind === 'none'
      ? 'Off'
      : loadKind === 'single'
        ? 'Single stack'
        : !usesBar(ex)
          ? 'Per side'
          : base > 0
            ? `Bar ${fmtNum(base) + ' ' + S.unit}`
            : 'No bar'
  return { plateLoading, loadKind, base, loadSeq, loadSummary }
}
