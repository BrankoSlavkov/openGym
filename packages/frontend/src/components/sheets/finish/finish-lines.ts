// The finish summary's "Last time and next time" and "Cardio" rows as text, without a framework
// (migration-plan.md, B5; was inside FinishSummary.tsx). The comparison itself is lib/finish-compare.ts.
import type { ProfileState } from '../../../store/useStore.ts'
import { exUnitOf, viewRow, shownWeight } from '../../../lib/ex-unit.ts'
import { EXIDX } from '../../../lib/exercises.ts'
import { fmtNum } from '../../../lib/format.ts'
import { fmtSec, setLabel } from '../../../lib/history.ts'
import { exerciseNameFor, exerciseNameClass } from '../../../lib/exercise-name.ts'
import { bandText } from '../../../lib/bands.ts'
import { speedUnitOf } from '../../../lib/speed.ts'
import { finishCompare, finishCardio } from '../../../lib/finish-compare.ts'
import type { Workout } from '../../../lib/domain-types.ts'
import { holdsLine, type LineSet, setsLine } from '../shared/sets-line.ts'

const TREND: Record<number, [icon: string, color: string]> = {
  1: ['arrowUp', 'var(--green)'],
  0: ['minus', 'var(--text-2)'],
  [-1]: ['arrowDown', 'var(--orange)'],
}
const NEXT_WORD = {
  up: 'step up',
  hold: 'same again',
  down: 'lighter',
  deload: 'deload',
  shorter: 'shorter',
}

export interface CompareLine {
  id: string
  name: string
  nameClass: string
  trend: { icon: string; color: string; label: string } | null
  today: string
  last: string | null
  next: string | null
  nextHold: string | null
}

const nameOf = (id: string) => {
  const ex = EXIDX[id]
  return { name: ex ? exerciseNameFor(ex) : id, nameClass: exerciseNameClass(ex) }
}

// One line for what was lifted and what was held: an exercise done both ways shows both.
function line(
  st: ProfileState,
  id: string,
  sets: readonly LineSet[] | null | undefined,
  holds: readonly LineSet[] | null | undefined,
) {
  return [
    sets?.length
      ? setsLine(
          sets.map((x) => viewRow(st, id, x)),
          exUnitOf(st, id),
        )
      : '',
    holds?.length
      ? holdsLine(
          holds.map((x) => viewRow(st, id, x)),
          exUnitOf(st, id),
        )
      : '',
  ]
    .filter(Boolean)
    .join('  ·  ')
}

export function compareLines(st: ProfileState, w: Workout): CompareLine[] {
  return finishCompare(st, w).map((row) => {
    const tr = row.trend == null ? null : TREND[row.trend]
    const t = row.trend ?? 0
    const next = row.next
    const hold = row.nextHold
    return {
      id: row.id,
      ...nameOf(row.id),
      trend: tr
        ? {
            icon: tr[0],
            color: tr[1],
            label: t > 0 ? 'Up on last time' : t < 0 ? 'Down on last time' : 'Same as last time',
          }
        : null,
      today: 'Today: ' + line(st, row.id, row.today, row.holds),
      last: row.last || row.lastHolds ? 'Last time: ' + line(st, row.id, row.last, row.lastHolds) : null,
      next: next
        ? 'Next time: ' +
          (next.w != null ? fmtNum(shownWeight(st, row.id, next.w)) + ' ' + exUnitOf(st, row.id) : '') +
          (next.w != null && next.r != null ? ' × ' : '') +
          (next.r != null ? next.r : '') +
          (next.bands ? ' × ' + bandText(next.bands) : '') +
          ' · ' +
          NEXT_WORD[next.kind]
        : null,
      nextHold: hold
        ? 'Next time: ' +
          (hold.w != null ? fmtNum(shownWeight(st, row.id, hold.w)) + ' ' + exUnitOf(st, row.id) + ' × ' : '') +
          fmtSec(hold.sec) +
          (hold.side ? ' · ' + 'per side' : '') +
          ' · ' +
          NEXT_WORD[hold.kind]
        : null,
    }
  })
}

// The cardio of the session, which "Last time and next time" leaves out: minutes, speed and the
// treadmill's incline as they were logged.
export function cardioLines(st: ProfileState, w: Workout) {
  return finishCardio(w).map((row) => ({
    ...nameOf(row.id),
    sets: row.sets.map((x) => setLabel(row.id, x, row.target, speedUnitOf(st))).join('  ·  '),
  }))
}
