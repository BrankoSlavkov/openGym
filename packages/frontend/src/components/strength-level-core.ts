// The strength level's words and rows, for StrengthLevel.tsx (React) and StrengthLevel.solid.tsx
// (Solid) (migration-plan.md, D5a). The levels themselves are lib/strength-level.ts.
import type { AppState } from '../lib/domain-types.ts'
import { EXIDX } from '../lib/exercises.ts'
import { exerciseNameText, fmtNum } from '../lib/format.ts'
import { isOn } from '../lib/modules.ts'
import { LEVEL_NAME, liftOf, strengthLevel, strengthLevels } from '../lib/strength-level.ts'
import type { LevelId, StrengthLevel } from '../lib/strength-level.ts'

/** How many lifts the Stats card lists until Show more. */
export const LEVEL_ROWS = 5

// A bodyweight ratio to two decimals whatever the weight decimals are set to: 1.25 is not 1.3.
const fmtRatio = (r: number) => new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 }).format(r)
const levelName = (name: LevelId | undefined) => (name ? LEVEL_NAME[name] : '')
const ratioText = (r: number) => `${fmtRatio(r)} × body weight`
const weightOf = (lv: StrengthLevel, w: number, unit: string | undefined) =>
  (lv.perBell ? `${fmtNum(w)} each` : fmtNum(w)) + ' ' + unit

/** An exercise's level; null when it has no standard, no estimate or no weigh-in, or the module is off. */
export function levelBlock(S: AppState, exId: string) {
  // Settings → Modules: Strength levels off hides the block; nothing is computed for it.
  if (!liftOf(exId) || !isOn(S, 'strength')) return null
  const lv = strengthLevel(S, exId)
  if (!lv) return null
  return {
    level: lv.level,
    name: levelName(lv.name),
    ratio: ratioText(lv.ratio),
    next: lv.next
      ? `${levelName(lv.next.name)} from an estimated 1RM of ${weightOf(lv, lv.next.weight, S.unit)}`
      : 'Top of the table. Take a bow.',
  }
}

/** The Stats card's rows, strongest first; `label` says the whole line to a screen reader. */
export function levelRows(S: AppState) {
  return strengthLevels(S).map((lv) => {
    const ex = EXIDX[lv.id] ? exerciseNameText(EXIDX[lv.id]) : lv.id
    const name = levelName(lv.name)
    return { key: lv.lift, ex, name, ratio: fmtRatio(lv.ratio), label: ex + ': ' + name + ', ' + ratioText(lv.ratio) }
  })
}
