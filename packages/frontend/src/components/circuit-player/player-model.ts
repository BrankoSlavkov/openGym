// What the circuit player shows, worked out from the run (CircuitPlayer.solid.tsx): plain functions,
// so the screen only draws them. The rules are lib/circuit.ts's; this picks the words and numbers.
import type { CircuitRun } from '../../store/useCircuit.ts'
import type { AppState } from '../../lib/domain-types.ts'
import type { RunStep } from '../../lib/circuit.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { exerciseNameText, fmtNum } from '../../lib/format.ts'
import { viewRow, exUnitOf } from '../../lib/ex-unit.ts'
import { runStep, stepEndsAt, leftOf, nextWorkAfter, stationNow, stepAt } from '../../lib/circuit.ts'
import { fmtClock } from '../../lib/circuit-copy.ts'
import { fmtMetres } from '../../lib/history.ts'

export type Station = CircuitRun['stations'][number]

export const nameOf = (id: string | undefined) => {
  const ex = id == null ? undefined : EXIDX[id]
  return ex ? exerciseNameText(ex) : String(id ?? '')
}

/** "12 reps · 20 kg", "0:30", "2 min": what one round of a station asks for. */
export function targetLine(S: AppState, st?: Station, now?: Station | null) {
  if (!st) return ''
  const s = now || st
  if (st.mode === 'time') return st.sec > 0 ? fmtClock(st.sec) : ''
  if (st.mode === 'cardio') return ''
  const parts = [st.mode === 'distance' ? fmtMetres(st.m) : s.reps === 1 ? `${s.reps} rep` : `${s.reps} reps`].filter(
    Boolean,
  )
  if (s.w > 0) parts.push(`${fmtNum(viewRow(S, st.id, { w: s.w }).w ?? s.w)} ${exUnitOf(S, st.id)}`)
  return parts.join(' · ')
}

// The index of a step, by walking from the current one (cheap: the next few only).
function stepIndexOf(run: CircuitRun, s: RunStep) {
  for (let i = run.i; i < run.i + 4 + run.stations.length * 3; i++) {
    const x = stepAt(run.cfg, run.stations, i)
    if (!x) return run.i
    if (x.k === s.k && x.m === s.m && x.r === s.r) return i
  }
  return run.i
}

export type Phase = 'prep' | 'rest' | 'work'

/** The running screen at one moment: null when the run has no step (it is over). */
export function runningView(run: CircuitRun, now: number) {
  const step = runStep(run)
  if (!step) return null
  const end = stepEndsAt(run)
  const left = leftOf(run, now)
  const st = stationNow(run, step.m)
  const base = run.stations[step.m]
  const emomDone = !!(step.emom && run.split)
  const phase: Phase = step.k === 'prep' ? 'prep' : step.k === 'rest' || emomDone ? 'rest' : 'work'
  // In a rest or get ready (an EMOM interval you finished counts as one) the screen is about what
  // comes next; otherwise the station on now.
  const ahead = phase !== 'work'
  const upNext = nextWorkAfter(run.cfg, run.stations, run.i)
  const focus = ahead ? upNext || step : step
  const focusSt = stationNow(run, focus.m)
  const ex = focusSt?.id === undefined ? undefined : EXIDX[focusSt.id]
  const after = ahead ? (upNext ? nextWorkAfter(run.cfg, run.stations, stepIndexOf(run, upNext)) : null) : upNext
  const total = step.sec
  const frac =
    end != null && total
      ? (end - (run.paused ?? now)) / (total * 1000)
      : run.capEndsAt && run.cfg.mode === 'amrap'
        ? (run.capEndsAt - (run.paused ?? now)) / (run.cfg.cap * 1000)
        : null
  const word = phase === 'prep' ? 'Get ready' : phase === 'rest' ? (step.warm ? 'Warm-up walk' : 'Rest') : 'Work'
  // An AMRAP's open station shows the cap, which is the clock that matters; a circuit's open
  // station counts up, so you see how long you have been at it.
  const capLeft = run.capEndsAt ? leftOf({ ...run, i: -1 }, now) : null
  const clock =
    end != null
      ? fmtClock(left)
      : capLeft != null
        ? fmtClock(capLeft)
        : fmtClock(Math.floor(((run.paused ?? now) - run.at) / 1000))
  return {
    step,
    st,
    base,
    emomDone,
    phase,
    showRest: ahead,
    focus,
    focusSt,
    ex,
    after,
    frac,
    word,
    clock,
    capLine: capLeft != null && end != null ? `${fmtClock(capLeft)} left on the clock` : '',
    repsStation: !ahead && step.k === 'work' && base?.mode === 'reps',
    doneLabel: step.k === 'work' ? (emomDone ? 'Next now' : 'Done') : 'Go now',
    doneIcon: step.k === 'work' && !emomDone ? 'check' : 'skipForward',
    focusName: nameOf(focusSt?.id),
  }
}
export type RunningView = NonNullable<ReturnType<typeof runningView>>
