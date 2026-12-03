// What one set of an exercise block draws around its row, and how its swipe behaves, for the React
// set (SetItem.tsx, SetSwipe.tsx) and the Solid one (SetItem.solid.tsx, SetSwipe.solid.tsx).
import type { SetRow } from '../../lib/domain-types.ts'
import { setSpanAt } from '../../lib/history.ts'
import { fmtNum } from '../../lib/format.ts'
import { maxRecordAt } from '../../lib/pyramid.ts'
import { setVideoOf } from '../../lib/set-videos.ts'
import { isWarmupRow } from '../../lib/workout-model.ts'
import type { BlockCtx } from './block-ctx.ts'

export function setItemInfo(ctx: BlockCtx, s: SetRow, i: number) {
  const { S, entry, H } = ctx
  const warm = isWarmupRow(s)
  const warmBefore = i > 0 && isWarmupRow(entry.sets[i - 1])
  // Numbering restarts per phase: with two warm-ups the first work set reads 1, not 3.
  const phaseNum = entry.sets.slice(0, i + 1).filter((x) => isWarmupRow(x) === warm).length
  // A timed per-side hold is an L row and an R row that delete and copy as one set, so they
  // also swipe as one: the L row's turn draws both, the R row's draws neither.
  const [spanStart, spanCount] = setSpanAt(entry.sets, i)
  // A pyramid's Max set: the reps are what you managed, not a number to hit, with the record to
  // beat at this set's weight or heavier, from before this session.
  const maxText = (() => {
    if (warm || !s.max) return null
    const rec = maxRecordAt(H.workouts, entry.id, s.w)
    const head = 'Max: as many reps as you can'
    if (!rec) return head
    return (
      head +
      ' · ' +
      (rec.w > 0
        ? rec.r === 1
          ? `Record: ${rec.r} rep at ${fmtNum(rec.w) + ' ' + S.unit}`
          : `Record: ${rec.r} reps at ${fmtNum(rec.w) + ' ' + S.unit}`
        : rec.r === 1
          ? `Record: ${rec.r} rep`
          : `Record: ${rec.r} reps`)
    )
  })()
  return {
    warm,
    warmBefore,
    isFirstWarmup: warm && !warmBefore,
    phaseNum,
    pairHead: spanCount === 2 && spanStart === i,
    pairTail: spanCount === 2 && spanStart !== i,
    video: setVideoOf(s),
    maxText,
  }
}

/**
 * The swipe of one set (Settings → Workout): toward the start of the line removes it with an Undo,
 * toward the end copies it below itself. The row closes whenever its exercise's rows change, the row
 * is ticked, or a rest or hold starts: rows are keyed by index, so an open row could otherwise end up
 * showing another set. A timed per-side pair comes here once, at its L row, and stands for both rows.
 */
export function setSwipe(ctx: BlockCtx, s: SetRow, i: number) {
  const { entry, editing, inSet, restEnds, working, S, setFlash, swipeHint } = ctx
  const [from, count] = setSpanAt(entry.sets, i)
  const mine = (j: number | null | undefined) => j != null && j >= from && j < from + count
  return {
    canDelete: editing || entry.sets.length > count,
    deleteName: inSet(s, i, 'Delete'),
    copyName: inSet(s, i, 'Copy set'),
    closeKey: [
      entry.sets.length,
      s.done ? 1 : 0,
      count === 2 && entry.sets[from + 1]?.done ? 1 : 0,
      s.sides?.L?.done ? 1 : 0,
      s.sides?.R?.done ? 1 : 0,
      restEnds || 0,
      working?.endsAt || 0,
      S.active?.cur,
    ].join('|'),
    flash: setFlash && mine(setFlash.i) ? setFlash.id : 0,
    peek: swipeHint && mine(swipeHint.i) ? swipeHint.id : 0,
  }
}
