import { useMemo } from 'react'
import { isAssisted } from '../../lib/exercises.ts'
import { perSetSessions, perSetLines, dropOffSet } from '../../lib/per-set.ts'
import { fmtNum } from '../../lib/format.ts'
import { SET_COLORS } from './shared.ts'
import type { formulaOf } from '../../lib/onerm.ts'
import type { ExerciseMode, Workout } from '../../lib/domain-types.ts'
import type { PerSetSession } from '../../lib/per-set.ts'

// Per set (issue #145): one line per set number, to see which set you drop off on — often not
// the last. Offered once two sessions are logged and one of them has two sets or more.
// Memoised like e1Pts: LineChart drops its hover whenever `points` changes identity.
// Loaded work is drawn as each set's estimated 1RM, so straight sets at one weight still part
// where reps were lost. Reps instead for unloaded work, an assistance machine (where a 1RM
// reads backwards), or a history of sets all past the estimate's rep cap.
export function usePerSet(
  xw: readonly Workout[],
  curEx: string | null,
  curMode: ExerciseMode,
  repsOnly: string | boolean | null,
  oneRmFormula: ReturnType<typeof formulaOf>,
  exFrom: number,
) {
  const perSet = useMemo(() => {
    if (!curEx || curMode !== 'reps') return null
    const usable = (list: readonly PerSetSession[]) => list.length >= 2 && list.some((s) => s.sets.length >= 2)
    let metric = repsOnly || isAssisted(curEx) ? 'reps' : 'e1rm'
    let sessions = perSetSessions(xw, curEx, { metric, formula: oneRmFormula })
    if (metric === 'e1rm' && !usable(sessions)) sessions = perSetSessions(xw, curEx, { metric: (metric = 'reps') })
    if (!usable(sessions)) return null
    const { lines, hidden } = perSetLines(sessions)
    const shown = new Set(lines.map((l) => l.n))
    return {
      series: lines.map((l) => ({ n: l.n, points: l.points, color: SET_COLORS[l.n - 1] ?? 'var(--label-2)' })),
      anchors: sessions.map((s) => ({
        t: s.t,
        d: s.d,
        y: Math.max(...s.sets.map((x) => x.y)),
        note: s.sets
          .filter((x) => shown.has(x.n))
          .map((x) => x.n + ': ' + (repsOnly ? x.r : fmtNum(x.w) + '×' + x.r))
          .join(' · '),
      })),
      ns: lines.map((l) => l.n),
      hidden,
      metric,
      drop: dropOffSet(sessions),
    }
  }, [xw, curEx, curMode, repsOnly, oneRmFormula])
  // The same sessions cut to the range; a set number with nothing left in it drops out of the legend.
  const perSetChart = useMemo(() => {
    if (!perSet) return null
    const series = perSet.series
      .map((s) => ({ ...s, points: s.points.filter((p) => p.t >= exFrom) }))
      .filter((s) => s.points.length)
    return { anchors: perSet.anchors.filter((p) => p.t >= exFrom), series, ns: series.map((s) => s.n) }
  }, [perSet, exFrom])
  return { perSet, perSetChart }
}
