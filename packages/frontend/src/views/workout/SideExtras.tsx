import type { SetRow, SetSide } from '../../lib/domain-types.ts'
import type { Side } from '../workout-block-types.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import Icon from '../../components/Icon.tsx'
import { isClusterSet, dropsOf, clustersOf } from '../../lib/workout-model.ts'
import { miniStepperFor } from './MiniStepper.tsx'
import type { BlockCtx } from './block-ctx.ts'

// A side's own drop-set/rest-pause sub-rows (issue #60): the intensifier is logged per limb, so
// the drops and bursts hang under that side's row, each editable, exactly like a straight set's
// do under its row. Reads the side object, not the aggregate.
export default function SideExtras({ ctx, s, i, side }: { ctx: BlockCtx; s: SetRow; i: number; side: Side }) {
  const { loadStep, stepLoad, setDropField, subSay, col1, col2, removeDrop, setClusterField, removeCluster } = ctx
  const miniStepper = miniStepperFor(stepLoad)
  const sd: SetSide = (s.sides && s.sides[side]) || {}
  return (
    <>
      {dropsOf(sd).map((d, di) => (
        <div className={'subrow' + (sd.done ? ' done' : '')} key={'d' + di}>
          <span className="subn">{`Drop ${di + 1}`}</span>
          {miniStepper(
            d.w,
            loadStep,
            true,
            (v) => setDropField(i, di, 'w', v, side),
            true,
            (x) => subSay(s, i, `Drop ${di + 1}`, nameIn(col1.hd, x), side),
          )}
          {miniStepper(
            d.r,
            1,
            false,
            (v) => setDropField(i, di, 'r', v, side),
            false,
            (x) => subSay(s, i, `Drop ${di + 1}`, nameIn(col2?.hd, x), side),
          )}
          <button
            className="iconbtn"
            aria-label={subSay(s, i, `Drop ${di + 1}`, 'Remove', side)}
            onClick={() => removeDrop(i, di)}
          >
            <Icon name="xmark" />
          </button>
        </div>
      ))}
      {clustersOf(sd).map((c, ci) => (
        <div className={'subrow' + (sd.done ? ' done' : '')} key={'c' + ci}>
          <span className="subn">{isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`}</span>
          {miniStepper(
            c.r,
            1,
            false,
            (v) => setClusterField(i, ci, v, side),
            false,
            (x) => subSay(s, i, isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`, nameIn(col2?.hd, x), side),
          )}
          <span className="dim small">{c.restSec}s</span>
          <button
            className="iconbtn"
            aria-label={subSay(s, i, isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`, 'Remove', side)}
            onClick={() => removeCluster(i, ci)}
          >
            <Icon name="xmark" />
          </button>
        </div>
      ))}
    </>
  )
}
