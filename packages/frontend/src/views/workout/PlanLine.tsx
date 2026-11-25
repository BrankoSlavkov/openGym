import type { EntryTarget } from '../../lib/domain-types.ts'
import { setsRepsOf } from '../../lib/history.ts'
import { isPyramid, pyramidLabel } from '../../lib/pyramid.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function PlanLine({ ctx }: { ctx: BlockCtx }) {
  const { entry, mode, timed } = ctx
  // The plan this exercise was built from (issue #275), on one quiet line in every view — the
  // routine's "2 × 10" is the thing the rows are measured against. When today's rows open
  // somewhere else, the same line says so: progression moved the sets or reps (a bodyweight
  // climb, a deload, an added set), or they carry last session's reps ("Your last session").
  // An entry built before plans were stamped, and a freestyle one, has no plan to show.
  const planned = entry.planned && mode !== 'cardio' ? entry.planned : null
  if (!planned) return null
  const today: EntryTarget = entry.target || {}
  // A pyramid reads as its targets, as on the routine row: "12 · 8 · 6 · Max · 12", never the
  // set count times the first target (#367). Its rows are the plan; nothing moves them.
  if (isPyramid(today))
    return (
      <div className="small dim planline" style={{ marginBottom: 'var(--planline-mb, 4px)' }}>
        {`Plan: ${pyramidLabel(today.pyramid ?? [])}`}
      </div>
    )
  const todaySets = today.sets || planned.sets || 1
  const inPlan = timed
    ? today.sec == null || today.sec === planned.sec
    : today.reps == null ||
      ((planned.repsMin ?? 0) > 0
        ? today.reps >= (planned.repsMin ?? 0) && today.reps <= (planned.reps ?? NaN)
        : today.reps === planned.reps)
  const note =
    todaySets !== (planned.sets || 1) || !inPlan
      ? `today ${setsRepsOf({ mode, sets: todaySets, reps: today.reps, sec: today.sec, m: today.m })}`
      : entry.carried
        ? 'reps from your last session'
        : null
  return (
    <div className="small dim planline" style={{ marginBottom: 'var(--planline-mb, 4px)' }}>
      {/* A session stamped before `planned` kept a carry's metres: today's, not the 20 m default. */}
      {`Plan: ${setsRepsOf({ ...(mode === 'distance' && (today.m ?? 0) > 0 ? { m: today.m } : {}), ...planned, mode })}`}
      {note ? ' · ' + note : ''}
    </div>
  )
}
