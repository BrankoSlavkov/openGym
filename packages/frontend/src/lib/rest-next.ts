// The set a rest is for, in one line for the notification at its end (QOL Q6): "Bench press,
// 80 kg × 8", "Plank, 45 s", "Treadmill, 20 min". The same next set the spoken cues name
// (lib/spoken-cues.ts nextSetAfter), in the unit the exercise is shown in.
import { nextSetAfter } from './spoken-cues.ts'
import { isWarmupRow, isSideSet } from './workout-model.ts'
import { modeOf } from './history.ts'
import { fmtNum, exerciseNameText } from './format.ts'
import { exerciseOf } from './exercises.ts'
import type { AppState } from './domain-types.ts'
import { viewEntry, exUnitOf } from './ex-unit.ts'

/** The next set after a rest started by entry `forIdx`, as a line, or '' when nothing is left. */
export function restNextLine(S?: AppState | null | undefined, forIdx?: number | undefined): string {
  const next = nextSetAfter(S?.active, forIdx)
  if (!next) return ''
  const entry: (NonNullable<AppState['active']>['entries'][number] & { n?: string }) | undefined =
    S?.active?.entries[next.idx]
  if (!S || !entry) return ''
  const view = viewEntry(S, entry) || entry
  const s = view?.sets?.[next.i]
  if (!s) return ''
  const ex = entry.id == null ? undefined : exerciseOf(entry.id)
  const name = (ex ? exerciseNameText(ex) : entry.n) || ''
  const unit = exUnitOf(S, entry.id)
  const mode = modeOf({ ...(entry.target || {}), id: entry.id })
  const side = isSideSet(s) ? s.sides.L : null
  const w = Number(side ? side.w : s.w) || 0
  const r = Number(side ? side.r : s.r) || 0
  let what = ''
  if (mode === 'cardio') {
    const min = Number(s.min) || 0
    if (min > 0) what = `${fmtNum(min)} min`
  } else if (mode === 'time') {
    const sec = Number(s.sec ?? entry.target?.sec) || 0
    const hold = sec > 0 ? `${sec} s` : ''
    what = [w > 0 ? `${fmtNum(w)} ${unit}` : '', hold].filter(Boolean).join(', ')
  } else if (r > 0) {
    what = w > 0 ? `${fmtNum(w)} ${unit} × ${r}` : r === 1 ? `${r} rep` : `${r} reps`
    if (side) what += ' ' + 'per side'
  }
  return [name, isWarmupRow(s) ? 'Warm-up' : '', what].filter(Boolean).join(', ')
}

/** The notification's title at the end of a rest: the next set when there is one. */
export const restOverTitle = (line?: string | null | undefined): string => (line ? `Rest’s over: ${line}` : 'Rest’s over. Next set!')
