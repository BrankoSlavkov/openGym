// What a circuit's card and a saved workout's circuit results say (CircuitCard.tsx and
// CircuitCard.solid.tsx): plain functions, so the React and the Solid card draw the same words.
import type { ActiveSession, Workout } from '../lib/domain-types.ts'
import type { CircuitRun } from '../store/useCircuit.ts'
import { circuitOf, previousResult, compareResult, runStep } from '../lib/circuit.ts'
import { circuitLine, resultLine, roundLabel, compareLine, modeName, fmtClock } from '../lib/circuit-copy.ts'

/** The card for the circuit at `unit` of the session, or null when it shows none. */
export function circuitCardView(A: ActiveSession | null | undefined, run: CircuitRun | null, unit: readonly number[]) {
  const first = unit?.[0]
  if (!A || first === undefined) return null
  const cfg = circuitOf(A.entries, unit, { onTarget: true })
  if (!cfg) return null
  // A saved workout opened for editing has no clock: its sets are fixed by hand.
  if (A.editingWorkoutId || A.backfill) return null
  const sg = A.entries[first]?.sg || null
  const mine = run && run.sg === sg && (run.wid == null || run.wid === A.id) ? run : null
  const live = !!mine && !mine.ended
  const done = (A.circuits || []).filter((c) => c.sg === sg).at(-1)
  const step = live && mine ? runStep(mine) : null
  const sub =
    live && mine
      ? mine.paused != null
        ? 'Paused'
        : roundLabel(mine.cfg, step, mine.stations.length)
      : done
        ? resultLine(done)
        : 'Tap start, put the phone down, follow the beeps.'
  return {
    first,
    line: circuitLine(cfg),
    sub,
    live,
    variant: live ? 'tinted' : 'primary',
    icon: live ? 'expand' : done ? 'repeat' : 'play',
    action: live ? 'Open' : done ? 'Again' : 'Start',
  }
}

/** A saved workout's circuits, each with its score, round times and the comparison with the time before. */
export function circuitResultsView(w: Workout, workouts: readonly Workout[] | null | undefined) {
  const list = Array.isArray(w?.circuits) ? w.circuits : []
  // "The time before" is the newest one saved before this workout, not after it.
  const before = (workouts || []).filter((x) => x && x.id !== w.id && (x.start || 0) < (w.start || 0))
  return list.map((c) => ({
    title: (c.name ? `${c.name} · ` : '') + modeName(c.cfg || c),
    score: resultLine(c),
    rounds:
      c.roundTimes && c.roundTimes.length > 1
        ? c.roundTimes.map((x, r) => `${`Round ${r + 1}`} ${fmtClock(x)}`).join('  ·  ')
        : '',
    cmp: compareLine(compareResult(c, previousResult(before, c))),
  }))
}
