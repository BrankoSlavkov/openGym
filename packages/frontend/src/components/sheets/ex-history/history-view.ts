// What the exercise history sheet shows, as plain functions of the state (migration-plan.md, B4; was
// inline in ExerciseHistorySheet.tsx). The history itself is lib/exercise-history.ts, the curves
// against body weight lib/relative-strength.ts, the records lib/set-records.ts, all unchanged.
import type { AppState } from '../../../lib/domain-types.ts'
import { profileUnit } from '../../../lib/ex-unit.ts'
import { fmtNum, fmtVol } from '../../../lib/format.ts'
import { currentDbLoad } from '../../../lib/dumbbells.ts'
import type { exerciseHistory, HistorySession } from '../../../lib/exercise-history.ts'
import type { formulaOf } from '../../../lib/onerm.ts'
import { relativeSeries, type RelativePoint } from '../../../lib/relative-strength.ts'
import { liveRecordsOn, savedEntryRecords, type RecordKind } from '../../../lib/set-records.ts'

export type History = ReturnType<typeof exerciseHistory>
type Formula = ReturnType<typeof formulaOf>
/** A point of the Bodyweight curve, in percent. */
export interface RelPoint {
  t: number
  d: RelativePoint['d']
  y: number
  assisted?: boolean
}

// Against body weight, as in Stats: the estimated 1RM (body weight included for bodyweight and
// assisted work) as a % of the body weight then. Only for rep work, and only once two sessions
// have a body weight to compare with. The 1RM estimate refuses sets above ~12 reps (lib/onerm.ts
// REP_CAP), so a calf raise or a leg press done for 15-20 has none; its curve then follows the
// heaviest set instead (as Stats does), when that one varies. An assistance machine has no 1RM
// either, and is always the heaviest set.
export function relCurve(
  st: AppState,
  exId: string,
  metric: History['metric'],
  formula: Formula,
): { pts: RelPoint[]; top: boolean } {
  if (metric !== 'weight' && metric !== 'reps') return { pts: [], top: false }
  const toPct = (p: RelativePoint): RelPoint => ({ t: p.t, d: p.d, y: p.y * 100, assisted: p.assisted })
  const est = relativeSeries(st, exId, { basis: 'e1rm', formula })
  if (est.length >= 2) return { pts: est.map(toPct), top: est.some((p) => p.assisted) }
  const top = relativeSeries(st, exId, { basis: 'top', formula })
  const y0 = top[0]?.y ?? 0
  const varies = top.length >= 2 && top.some((p) => Math.abs(p.y - y0) > 1e-9)
  return varies ? { pts: top.map(toPct), top: true } : { pts: [], top: false }
}

/** The unit of the history's own metric. */
export const metricUnit = (metric: History['metric'], unit: string | undefined) =>
  metric === 'weight' ? unit : metric === 'reps' ? 'reps' : metric === 'sec' ? 's' : metric === 'm' ? 'm' : 'min'

/** The curves to choose from. Only reps work with a load produces an estimate. */
export function curveOptions(h: History, canRel: boolean): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = []
  if (h.e1rmPoints.length > 0 && h.metric === 'weight')
    out.push({ value: 'top', label: 'Top set' }, { value: 'e1rm', label: 'Est. 1RM' })
  if (canRel) {
    if (!out.length) out.push({ value: 'top', label: h.metric === 'reps' ? 'Max reps' : 'Top set' })
    out.push({ value: 'bodyweight', label: 'Bodyweight' })
  }
  return out
}

/** The trophies each set of a session earned, against the sessions before it. */
export function sessionRecords(st: AppState, exId: string, s: HistorySession, formula: Formula): RecordKind[][] {
  if (!liveRecordsOn(st)) return []
  const wk = (st.workouts || []).find((x) => x.id != null && x.id === s.id)
  return wk && s.mode === 'reps'
    ? savedEntryRecords(st, wk, { id: exId, sets: s.sets }, { as: currentDbLoad(st, exId), formula })
    : []
}

/** The line under a session's sets: its volume and estimated 1RM. */
export const sessionTail = (st: AppState, s: HistorySession) =>
  [
    s.volume != null && s.volume > 0 && 'Volume' + ' ' + fmtVol(s.volume, profileUnit(st)),
    s.e1rm != null && 'Est. 1RM' + ' ' + fmtNum(s.e1rm) + ' ' + st.unit,
  ]
    .filter(Boolean)
    .join(' · ')
