// What the quiet lines of an exercise block say, for the React lines (PlanLine.tsx, RefLine.tsx,
// PlateLine.tsx) and the Solid ones (*.solid.tsx beside them).
import type { EntryTarget } from '../../lib/domain-types.ts'
import { setsRepsOf, setLabel } from '../../lib/history.ts'
import { isPyramid, pyramidLabel } from '../../lib/pyramid.ts'
import { fmtDate, fmtDaysAgo, fmtPlate, todayISO } from '../../lib/format.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import { bestSetFor } from '../../lib/exercise-history.ts'
import { usesBar } from '../../lib/bar.ts'
import { sameLoad, plateDelta } from '../../lib/plates.ts'
import { plateText } from '../../lib/plate-text.ts'
import { isOn } from '../../lib/modules.ts'
import type { BlockCtx } from './block-ctx.ts'

/**
 * The plan this exercise was built from (issue #275), on one quiet line in every view: the
 * routine's "2 × 10" is the thing the rows are measured against. When today's rows open somewhere
 * else, the same line says so: progression moved the sets or reps (a bodyweight climb, a deload, an
 * added set), or they carry last session's reps ("Your last session"). An entry built before plans
 * were stamped, and a freestyle one, has no plan to show (null).
 */
export function planLine({ entry, mode, timed }: Pick<BlockCtx, 'entry' | 'mode' | 'timed'>): string | null {
  const planned = entry.planned && mode !== 'cardio' ? entry.planned : null
  if (!planned) return null
  const today: EntryTarget = entry.target || {}
  // A pyramid reads as its targets, as on the routine row: "12 · 8 · 6 · Max · 12", never the
  // set count times the first target (#367). Its rows are the plan; nothing moves them.
  if (isPyramid(today)) return `Plan: ${pyramidLabel(today.pyramid ?? [])}`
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
  // A session stamped before `planned` kept a carry's metres: today's, not the 20 m default.
  const plan = `Plan: ${setsRepsOf({ ...(mode === 'distance' && (today.m ?? 0) > 0 ? { m: today.m } : {}), ...planned, mode })}`
  return plan + (note ? ' · ' + note : '')
}

/**
 * What the rows are held against (#173): the last time in this routine (#216), or the best set of
 * the exercise ever logged; after a bad day, "last time" puts the bad day on the screen as the
 * number to beat. Tapping the line switches between the two, and the choice is the profile's
 * (S.logRef), so every exercise and the next session follow it. Null: no line.
 */
export function refLine({
  S,
  H,
  entry,
  mode,
  meaning,
  last,
}: Pick<BlockCtx, 'S' | 'H' | 'entry' | 'mode' | 'meaning' | 'last'>) {
  const refBest = S.logRef === 'best'
  const ref = refBest ? bestSetFor(H, entry.id, mode, meaning) : last
  // An exercise logged before only in another mode (reps then, a hold today) has a last time but
  // no best set to hold today's rows against. The line stays and says so: gone, it took the
  // switch back to "Last time" with it, reachable then only from Settings or another card.
  // How long ago reads at a glance (#363): "3 days ago", counted from the session's own day, so a
  // workout logged into the past is not told its last time was "today". The date itself stays
  // in the hover title and in what a screen reader hears.
  const label = refBest ? 'Best set' : 'Last time'
  const ago = ref ? fmtDaysAgo(ref.d ?? '', S.active?.d || todayISO()) : ''
  const sets = ref
    ? ('set' in ref ? [ref.set] : ref.sets).map((s) => setLabel(entry.id, s, ref.target, speedUnitOf(S)))
    : []
  const text = ref
    ? `${label} (${ago}, ${fmtDate(ref.d, true, true)}): ` + sets.join(', ')
    : refBest && last
      ? 'Best set: nothing logged this way yet'
      : null
  if (!text) return null
  const action = refBest ? 'Show last time instead' : 'Show your best set instead'
  return {
    refBest,
    /** Whether there is a reference (not the "nothing logged" line), and its day. */
    has: !!ref,
    d: ref?.d,
    date: ref ? fmtDate(ref.d, true, true) : '',
    label,
    ago,
    sets,
    text,
    action,
  }
}

/**
 * The plate line under a set row (or a drop sub-row), by its key in the block's loads: shown on the
 * first loaded row and whenever the stack changes from the loaded row before it, so a run of equal
 * weights shows its plates once. What to strip and what to add rides along, except in the compact
 * view. Null: no line.
 */
export function plateLine(ctx: Pick<BlockCtx, 'S' | 'loadSeq' | 'base' | 'ex' | 'dense'>, key: string) {
  const { S, loadSeq, base, ex, dense } = ctx
  if (!isOn(S, 'plates')) return null // Settings → Modules: Plates and warm-ups off
  const at = loadSeq.findIndex((x) => x.key === key)
  const L = loadSeq[at]?.load ?? null
  if (!L) return null
  let p = at - 1
  while (p >= 0 && !loadSeq[p]?.load) p--
  const prev = loadSeq[p]?.load ?? null
  if (prev && sameLoad(prev, L)) return null
  // "+" between plates: "45 + 5 per side" reads as a sum, a dot did not (Boris, 2026-09-13).
  // The first line names the bar it counts with (lib/plate-text.ts).
  const text = plateText(L, { unit: S.unit, base, first: !prev, bar: usesBar(ex) })
  const d = prev && !dense ? plateDelta(prev.plates, L.plates) : null
  const moves = d ? [...d.strip.map((w) => '−' + fmtPlate(w)), ...d.add.map((w) => '+' + fmtPlate(w))] : []
  return {
    text,
    short: L.missing > 0 ? `${fmtPlate(L.missing) + ' ' + S.unit} short` : null,
    moves: moves.join(' '),
  }
}
