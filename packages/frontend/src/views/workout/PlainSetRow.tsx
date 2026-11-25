import type { SetRow } from '../../lib/domain-types.ts'
import Icon from '../../components/Icon.tsx'
import { Check } from '../../components/ui.tsx'
import SetMarks from './SetMarks.tsx'
import EffortCell from './EffortCell.tsx'
import NumCell from './NumCell.tsx'
import type { NumCol, EffortCol } from './set-columns.ts'
import type { BlockCtx } from './block-ctx.ts'

// A plain set row (anything but a reps L/R stack). Its own function since a timed per-side
// hold draws two of them, L then R, inside one swipe so the pair slides as the one set it is.
export default function PlainSetRow({ ctx, s, i }: { ctx: BlockCtx; s: SetRow; i: number }) {
  const {
    onSetRowRef,
    col1,
    col2,
    col3,
    timed,
    editing,
    working,
    optsId,
    inEx,
    inSet,
    trendSay,
    failSay,
    setSay,
    doneSay,
    setNumOf,
    sideTagOf,
    openSetMenu,
    onStartTimed,
    onToggle,
  } = ctx
  const cell = (s: SetRow, i: number, col: NumCol, cls: string) => <NumCell ctx={ctx} s={s} i={i} col={col} cls={cls} />
  const effortCell = (s: SetRow, i: number, col: EffortCol) => <EffortCell ctx={ctx} s={s} i={i} col={col} />
  return (
    <div
      ref={(el) => onSetRowRef?.(i, el)}
      data-tour="set"
      className={'setrow' + (s.done ? ' done' : '') + (col3 ? ' eff3' : '') + (timed ? ' timed' : '')}
    >
      <button
        type="button"
        className="n"
        aria-label={inEx(trendSay(i, failSay(s, setSay(s, i))))}
        aria-describedby={optsId}
        title="More"
        onClick={() => openSetMenu(s, i)}
      >
        {setNumOf(s, i)}
        <SetMarks ctx={ctx} s={s} i={i} />
      </button>
      {/* Both words sit in the pill's one grid cell (::before/::after, hidden), so Left and
          Right are as wide as the longer of the two in every language and the inputs
          after them line up (#322). */}
      {sideTagOf(s) && (
        <span className="tag acc nocap sidepill" data-l="Left" data-r="Right">
          <span>{sideTagOf(s)}</span>
        </span>
      )}
      {cell(s, i, col1, 'w')}
      {col2 && cell(s, i, col2, col2.dec ? 'r dec' : 'r')}
      {col3 && ('eff' in col3 ? effortCell(s, i, col3) : cell(s, i, col3, 'r inc'))}
      {/* A timed set is started, not typed: the timer counts the hold down and checks the
          set off itself. The checkbox stays for anyone who timed it on their own watch. */}
      {timed && !editing && (
        <button
          className="setgo"
          aria-label={inSet(s, i, 'Start set')}
          disabled={s.done || !!working}
          onClick={() => onStartTimed(i)}
        >
          <Icon name="play" />
        </button>
      )}
      <Check checked={s.done} tour="tick" label={doneSay(s, i)} onChange={() => onToggle(i)} />
    </div>
  )
}
