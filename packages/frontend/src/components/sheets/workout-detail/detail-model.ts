// What a past workout's detail sheet lists, without a framework (migration-plan.md, B5; was inside
// WorkoutDetailSheet.tsx): each set as logged with its arrow against last time (#907,
// lib/set-trend.ts), its trophies (lib/set-records.ts), its note and colour tag, and every set's
// note numbered the way the workout numbers its rows.
import type { ProfileState } from '../../../store/useStore.ts'
import { exUnitOf, viewEntry } from '../../../lib/ex-unit.ts'
import { EXIDX, isAssisted } from '../../../lib/exercises.ts'
import { setLabel } from '../../../lib/history.ts'
import { exerciseNameFor } from '../../../lib/exercise-name.ts'
import { formulaOf } from '../../../lib/onerm.ts'
import { setTrendOn, setTrendsFor, lastTimeBefore, trendGlyph, trendLabel } from '../../../lib/set-trend.ts'
import { setNoteOf } from '../../../lib/set-notes.ts'
import { setTagOf, setTagName } from '../../../lib/set-tags.ts'
import { entryDbLoad } from '../../../lib/dumbbells.ts'
import { speedUnitOf } from '../../../lib/speed.ts'
import { savedEntryRecords, liveRecordsOn } from '../../../lib/set-records.ts'
import { isWarmupRow, hasCompletedWork, isSideSet } from '../../../lib/workout-model.ts'
import type { SetRow, Workout, WorkoutEntry } from '../../../lib/domain-types.ts'

export interface DetailSet {
  key: number
  text: string
  trend: { cls: string; label: string; glyph: string } | null
  records: string[] | null
  assisted: boolean
  note: string
  tag: { color: string; shape: string; name: string } | null
}

export const entryName = (e: WorkoutEntry) => {
  const ex = e.id ? EXIDX[e.id] : undefined
  return ex ? exerciseNameFor(ex) : e.n || e.id || ''
}

// A per-side hold is one row per side: it says which, as a per-side lift does ("L 15×8 · R 15×7").
const sideOfHold = (s: SetRow) =>
  (s.side === 'L' || s.side === 'R') && Number(s.sec) > 0 && !(Number(s.r) > 0) && !isSideSet(s) ? s.side : ''

/** The completed sets of `e` as the sheet lists them; last time as the log stood before `w`. */
export function detailSets(st: ProfileState, w: Workout, e: WorkoutEntry): DetailSet[] {
  const ve = viewEntry(st, e)
  const last = setTrendOn(st) ? lastTimeBefore(st, w, e) : null
  const trends = last ? setTrendsFor(ve, viewEntry(st, { ...last, id: e.id }), { formula: formulaOf(st) }) : []
  // The same trophies the sets earned live (lib/set-records.ts), against the workouts before this one.
  const recs = liveRecordsOn(st) ? savedEntryRecords(st, w, e, { as: entryDbLoad(e), formula: formulaOf(st) }) : []
  const unit = exUnitOf(st, e.id)
  return (ve.sets || []).flatMap((s, j): DetailSet[] => {
    if (!hasCompletedWork(s)) return []
    const trend = trends[j]
    const rec = recs[j]
    const tag = setTagOf(s)
    const side = sideOfHold(s)
    return [
      {
        key: j,
        text: (side ? side + ' ' : '') + setLabel(e.id, s, e.target, speedUnitOf(st)),
        trend: trend
          ? {
              cls: 'settrend inline ' + (trend.dir > 0 ? 'up' : trend.dir < 0 ? 'down' : 'same'),
              label: trendLabel(trend, unit),
              glyph: trendGlyph(trend),
            }
          : null,
        records: rec && rec.length > 0 ? [...rec] : null,
        assisted: isAssisted(e.id),
        note: setNoteOf(s) || '',
        tag: tag ? { color: tag.color, shape: tag.shape, name: setTagName(tag.id) } : null,
      },
    ]
  })
}

/** Every set's note of an entry, numbered the way the workout numbers its rows (warm-ups apart). */
export const setNotesOf = (e: WorkoutEntry) =>
  (e.sets || [])
    .map((s, i) => ({ i, s }))
    .filter((x) => setNoteOf(x.s) && hasCompletedWork(x.s))
    .map(({ i, s }) => {
      const warm = isWarmupRow(s)
      const n = (e.sets || []).slice(0, i + 1).filter((x) => isWarmupRow(x) === warm).length
      return {
        i,
        label: warm ? 'Warm-up' + ' ' + n : `Set ${s.side ? Math.ceil(n / 2) : n}`,
        note: setNoteOf(s),
      }
    })
