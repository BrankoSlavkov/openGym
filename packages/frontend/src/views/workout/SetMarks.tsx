import type { SetRow } from '../../lib/domain-types.ts'
import { isFailureSet } from '../../lib/workout-model.ts'
import { trendGlyph } from '../../lib/set-trend.ts'
import { setTagOf } from '../../lib/set-tags.ts'
import type { BlockCtx } from './block-ctx.ts'

// What a set's number wears (PlainSetRow.tsx, SetItem.tsx): failure, its colour tag, its trend.
export default function SetMarks({ ctx, s, i }: { ctx: BlockCtx; s: SetRow; i: number }) {
  const { trends } = ctx
  // A set taken to failure wears a small "F" on its number, the button every row's menu opens
  // from. The button's own label speaks for it, so a screen reader hears it with the set number.
  const failMark = (s: SetRow) =>
    isFailureSet(s) ? (
      <span className="failmark" aria-hidden="true">
        F
      </span>
    ) : null
  // The set's colour tag: its shape in its colour, beside the number; said with the number.
  const tagMark = (s: SetRow) => {
    const tag = setTagOf(s)
    return tag ? (
      <span className="settag" style={{ '--tag': tag.color }} aria-hidden="true">
        {tag.shape}
      </span>
    ) : null
  }
  const trendMark = (i: number) => {
    const tr = trends?.[i]
    return tr ? (
      <span className={'settrend ' + (tr.dir > 0 ? 'up' : tr.dir < 0 ? 'down' : 'same')} aria-hidden="true">
        {trendGlyph(tr)}
      </span>
    ) : null
  }
  return (
    <>
      {failMark(s)}
      {tagMark(s)}
      {trendMark(i)}
    </>
  )
}
