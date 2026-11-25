import * as stylex from '@stylexjs/stylex'
import { componentStyles } from '../Workout.styles.ts'
import { Fragment } from 'react'
import type { SetRow } from '../../lib/domain-types.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import Icon from '../../components/Icon.tsx'
import { isDropSet, isRestPauseSet, isClusterSet, dropsOf, clustersOf } from '../../lib/workout-model.ts'
import PlateLine from './PlateLine.tsx'
import { miniStepperFor } from './MiniStepper.tsx'
import type { BlockCtx } from './block-ctx.ts'

// The drops, bursts and mini-sets under a straight set row (SetItem.tsx), and the chips that add them.
export default function SetDrops({ ctx, s, i }: { ctx: BlockCtx; s: SetRow; i: number }) {
  const {
    loadStep,
    stepLoad,
    setDropField,
    subSay,
    col1,
    col2,
    removeDrop,
    setClusterField,
    removeCluster,
    wc,
    inSet,
    addDropRow,
    addBurstRow,
  } = ctx
  const miniStepper = miniStepperFor(stepLoad)
  const loadLine = (key: string) => <PlateLine ctx={ctx} rowKey={key} />
  return (
    <>
      {dropsOf(s)
        .map((d, di) => (
          <div className={'subrow' + (s.done ? ' done' : '')} key={'d' + di}>
            <span className="subn">{`Drop ${di + 1}`}</span>
            {miniStepper(
              d.w,
              loadStep,
              true,
              (v) => setDropField(i, di, 'w', v),
              true,
              (x) => subSay(s, i, `Drop ${di + 1}`, nameIn(col1.hd, x)),
            )}
            {miniStepper(
              d.r,
              1,
              false,
              (v) => setDropField(i, di, 'r', v),
              false,
              (x) => subSay(s, i, `Drop ${di + 1}`, nameIn(col2?.hd, x)),
            )}
            <button
              className="iconbtn"
              aria-label={subSay(s, i, `Drop ${di + 1}`, 'Remove')}
              onClick={() => removeDrop(i, di)}
            >
              <Icon name="xmark" />
            </button>
          </div>
        ))
        .flatMap((el, di) => [el, <Fragment key={'dl' + di}>{loadLine(i + ':d' + di)}</Fragment>])}
      {clustersOf(s).map((c, ci) => (
        <div className={'subrow' + (s.done ? ' done' : '')} key={'c' + ci}>
          <span className="subn">{isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`}</span>
          {miniStepper(
            c.r,
            1,
            false,
            (v) => setClusterField(i, ci, v),
            false,
            (x) => subSay(s, i, isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`, nameIn(col2?.hd, x)),
          )}
          <span className="dim small">{c.restSec}s</span>
          <button
            className="iconbtn"
            aria-label={subSay(s, i, isClusterSet(s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`, 'Remove')}
            onClick={() => removeCluster(i, ci)}
          >
            <Icon name="xmark" />
          </button>
        </div>
      ))}
      {wc.setShortcuts && (
        <div className={'setextra ' + stylex.props(componentStyles.setextra).className}>
          {!isRestPauseSet(s) && (
            <button className="chip add" aria-label={inSet(s, i, '+ Drop')} onClick={() => addDropRow(i)}>
              <Icon name="arrowDown" />+ Drop
            </button>
          )}
          {!isDropSet(s) && (
            <button
              className="chip add"
              aria-label={inSet(s, i, isClusterSet(s) ? '+ Mini-set' : '+ Burst')}
              onClick={() => addBurstRow(i)}
            >
              <Icon name="bolt" />
              {isClusterSet(s) ? '+ Mini-set' : '+ Burst'}
            </button>
          )}
        </div>
      )}
    </>
  )
}
