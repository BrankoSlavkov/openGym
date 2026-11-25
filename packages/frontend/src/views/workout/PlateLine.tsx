import { usesBar } from '../../lib/bar.ts'
import { sameLoad, plateDelta } from '../../lib/plates.ts'
import { plateText } from '../../lib/plate-text.ts'
import { fmtPlate } from '../../lib/format.ts'
import Icon from '../../components/Icon.tsx'
import { isOn } from '../../lib/modules.ts'
import type { BlockCtx } from './block-ctx.ts'

// The line under a set row (or a drop sub-row): shown on the first loaded row and whenever the
// stack changes from the loaded row before it, so a run of equal weights shows its plates once.
// What to strip and what to add rides along, except in the compact view.
export default function PlateLine({ ctx, rowKey: key }: { ctx: BlockCtx; rowKey: string }) {
  const { S, loadSeq, base, ex, dense } = ctx
  if (!isOn(S, 'plates')) return null // Settings → Modules: Plates and warm-ups off
  const at = loadSeq.findIndex((x) => x.key === key)
  const L = loadSeq[at]?.load ?? null
  if (!L) return null
  let p = at - 1
  while (p >= 0 && !loadSeq[p]?.load) p--
  const prev = loadSeq[p]?.load ?? null
  if (prev && sameLoad(prev, L)) return null
  // "+" between plates: "45 + 5 per side" reads as a sum, a dot did not (Boris, 2026-09-13).
  // The first line names the bar it counts with (lib/plate-text.ts).
  const text = plateText(L, { unit: S.unit, base, first: !prev, bar: usesBar(ex) })
  const d = prev && !dense ? plateDelta(prev.plates, L.plates) : null
  const moves = d ? [...d.strip.map((w) => '−' + fmtPlate(w)), ...d.add.map((w) => '+' + fmtPlate(w))] : []
  return (
    <div className="plateline">
      <Icon name="plate" />
      <span>
        {text}
        {L.missing > 0 && (
          <>
            {' '}
            · <span className="short">{`${fmtPlate(L.missing) + ' ' + S.unit} short`}</span>
          </>
        )}
      </span>
      {moves.length > 0 && <span className="moves">{moves.join(' ')}</span>}
    </div>
  )
}
