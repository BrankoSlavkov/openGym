// The words of a circuit (lib/circuit.js): what each mode is called, its one-line plan, what the
// player says out loud and what the history shows. Kept apart from the engine.
import { RUNWALK } from './circuit.ts'
import type { compareResult, RunStep } from './circuit.ts'
import type { CircuitConfig, CircuitResult } from './domain-types.ts'

/** A clock face: 0:20, 1:00, 12:30, 1:05:00. Digits stay Western, as everywhere in the app. */
export function fmtClock(sec: unknown) {
  const n = Math.max(0, Math.round(Number(sec)) || 0)
  const h = Math.floor(n / 3600),
    m = Math.floor((n % 3600) / 60),
    s = n % 60
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

const MODE_NAME = {
  circuit: 'Circuit',
  amrap: 'AMRAP',
  emom: 'EMOM',
  intervals: 'Intervals',
}
export const modeName = (cfg?: Partial<CircuitConfig> | null | undefined) =>
  cfg?.program === 'runwalk' ? 'Run/walk program' : (cfg?.mode && MODE_NAME[cfg.mode]) || 'Superset'

/** The plan in one line: "EMOM · every 1:00, 10 times". */
export function circuitLine(cfg?: CircuitConfig | null | undefined) {
  if (!cfg) return ''
  const name = modeName(cfg)
  if (cfg.mode === 'circuit') return `${name} · ${cfg.rounds === 1 ? `${cfg.rounds} round` : `${cfg.rounds} rounds`}`
  if (cfg.mode === 'amrap') return `${name} · ${`${fmtClock(cfg.cap)} on the clock`}`
  if (cfg.mode === 'emom') return `${name} · ${`every ${fmtClock(cfg.every)}, ${cfg.count} times`}`
  if (cfg.program === 'runwalk') return `${name} · ${`Level ${cfg.level} of ${RUNWALK.length}`}`
  return `${name} · ${`${fmtClock(cfg.work)} on, ${fmtClock(cfg.rest)} off`} × ${cfg.rounds}`
}

/** What a mode is for, under its name in the picker. */
export const MODE_HINT = {
  superset: 'Back-to-back, at your own pace. The classic.',
  circuit: 'Rounds over your stations. Tap Done, move on, repeat.',
  amrap: 'As many rounds as you can before the clock says stop.',
  emom: 'A new interval every minute on the minute. Finish early, rest the rest.',
  intervals: 'Work, rest, repeat. Tabata is 20 on, 10 off, 8 times.',
  runwalk: 'Run a bit, walk a bit, run a little more each level. Three finished runs move you up.',
}

/** A saved result in a line: "6 rounds + 4 reps" for AMRAP, "3 rounds · 4:12" otherwise. */
export function resultLine(res?: CircuitResult | null | undefined) {
  if (!res) return ''
  if (res.mode === 'amrap') return `${res.rounds} rounds + ${res.extra} reps`
  if (res.mode === 'emom' || res.mode === 'intervals') return `${modeName(res.cfg || res)} · ${fmtClock(res.sec)}`
  return `${res.rounds === 1 ? `${res.rounds} round` : `${res.rounds} rounds`} · ${fmtClock(res.sec)}`
}

/** Today against last time (lib/circuit.js compareResult), or ''. */
export function compareLine(cmp: ReturnType<typeof compareResult>) {
  if (!cmp) return ''
  if (cmp.kind === 'same') return 'Same as last time. Consistency is a superpower.'
  if (cmp.kind === 'rounds')
    return cmp.delta > 0 ? `${cmp.delta} more rounds than last time` : `${-cmp.delta} fewer rounds than last time`
  if (cmp.kind === 'reps')
    return cmp.delta > 0 ? `${cmp.delta} more reps than last time` : `${-cmp.delta} fewer reps than last time`
  return cmp.delta < 0
    ? `Round ${cmp.round} today: ${-cmp.delta} s faster than last time`
    : `Round ${cmp.round} today: ${cmp.delta} s slower than last time`
}

/** The player's round counter: "Round 2 of 5", "Interval 4 of 10", AMRAP just "Round 3". */
export function roundLabel(cfg: CircuitConfig, step: RunStep | null | undefined, stations: number) {
  if (!step || step.k === 'prep') return 'Get ready'
  if (step.warm) return 'Warm-up walk'
  if (cfg.mode === 'emom') {
    const i = step.r * stations + step.m + 1
    return `Interval ${Math.min(i, Number(cfg.count))} of ${cfg.count}`
  }
  if (cfg.mode === 'amrap') return `Round ${step.r + 1}`
  return `Round ${Math.min(step.r + 1, Number(cfg.rounds))} of ${cfg.rounds}`
}

/** What the voice and the notification say when a step begins. */
export const cueWords = {
  work: (name: string, step?: RunStep | null) => (step?.r === 0 || step?.m !== 0 ? `Go! ${name}` : `Round ${step.r + 1}. Go! ${name}`),
  rest: (name: string, step?: RunStep | null) =>
    step?.warm
      ? 'Warm-up walk. Easy does it.'
      : step?.round
        ? `Round done. Breathe. ${name} is next`
        : `Rest. ${name} is next`,
  end: () => 'Time! That’s the circuit.',
}
