// The circuit player's clock (lib/circuit.js decides, this runs it): one run at a time, for one
// group of the workout in progress. Kept in its own store, beside useUI's rest and hold timers,
// which it stops while it runs (they must never run together). The run is plain data and lives
// on in localStorage, so a reload or the app being killed comes back to where the clock is.
//
// Every finished station is written into the session at once (lib/circuit.js logStation), so
// the history, the stats and a sync see the real sets as they happen.
import { create } from 'zustand'
import type { ActiveSession } from '../lib/domain-types.ts'
import { useStore } from './useStore.ts'
import { useUI } from './useUI.ts'
import {
  startRun,
  tickRun,
  doneStep,
  skipStep,
  pauseRun,
  resumeRun,
  stopRun,
  runStep,
  stepEndsAt,
  leftOf,
  logStation,
  trimUnlogged,
  runResult,
  circuitOf,
  stationsOf,
  programAdvance,
  stationNow,
} from '../lib/circuit.ts'
import { cueWords } from '../lib/circuit-copy.ts'
import { supersetMeta } from '../lib/superset-meta.ts'
import { modeOf, supersetUnits } from '../lib/history.ts'
import { EXIDX } from '../lib/exercises.ts'
import { exerciseNameText } from '../lib/format.ts'
import { beep, chime, vibrate, unlock } from '../lib/sound.ts'
import { speak, voiceOpts } from '../lib/speech.ts'

const KEY = 'gym_circuit_v1'
const TICK_MS = 200
// A step that began longer ago than this is caught up quietly (the phone was asleep): no beep
// for a "Go" that happened two minutes ago.
const FRESH_MS = 1500

const store = () => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}
/** A run of lib/circuit.ts, one step of it (the run after a tick and what happened), and its result. */
export type CircuitRun = ReturnType<typeof startRun>
export type CircuitStep = ReturnType<typeof tickRun>
export type CircuitEvent = CircuitStep['events'][number]
export type CircuitRunResult = ReturnType<typeof runResult>
export interface CircuitState {
  /** lib/circuit.js run, or null. */
  run: CircuitRun | null
  /** The full-screen player is up. */
  open: boolean
  /** The station the cap caught you in: how many reps did you get? */
  ask: { m: number } | null
  /** The saved result of the run that just ended, for the player's last screen. */
  result: CircuitRunResult | null
  /** The group a player opened on, before its clock starts. */
  pending?: { idx: number } | null
  openAt: (idx: number) => boolean
  close: () => void
  start: () => void
  apply: (step: { run: CircuitRun | null; events: CircuitEvent[] }, now?: number) => void
  tick: (now?: number) => void
  loop: () => void
  done: () => void
  skip: () => void
  pause: () => void
  resume: () => void
  stop: () => void
  adjust: (m: number, patch: { reps?: number; w?: number }) => void
  finish: (partialReps?: number) => void
  wrapUp: () => void
  reset: () => void
}

const save = (run: CircuitRun | null) => {
  try {
    if (run) store()?.setItem(KEY, JSON.stringify(run))
    else store()?.removeItem(KEY)
  } catch {
    /* the run just does not survive a reload */
  }
}
const load = (): CircuitRun | null => {
  try {
    const v: unknown = JSON.parse(store()?.getItem(KEY) || 'null')
    // Written by save() only (v: 1): a run as lib/circuit.ts keeps it.
    return v && typeof v === 'object' && 'v' in v && v.v === 1 ? (v as CircuitRun) : null
  } catch {
    return null
  }
}

const nameOf = (id: unknown) => {
  const ex = typeof id === 'string' ? EXIDX[id] : undefined
  return ex ? exerciseNameText(ex) : String(id ?? '')
}
const S = () => useStore.getState().S
const sound = () => !!S()?.sound
const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden'

let timer: ReturnType<typeof setInterval> | null = null
let lastBeep: string | null = null

/** The group around entry `idx` of the running workout: { unit, sg, cfg, roundRest }, or null. */
export function circuitUnitAt(active: ActiveSession | null | undefined, idx: number | undefined) {
  if (!active?.entries?.length) return null
  const unit = supersetUnits(active.entries).find((u: number[]) => idx != null && u.includes(idx))
  const first = unit?.[0]
  if (!unit || first === undefined) return null
  const cfg = circuitOf(active.entries, unit, { onTarget: true })
  if (!cfg) return null
  return {
    unit,
    sg: active.entries[first]?.sg || null,
    cfg,
    roundRest: supersetMeta(active.entries, unit, { onTarget: true }).rest,
  }
}

function say(text: string, opts?: Record<string, unknown>) {
  const st = S()
  if (!text || st?.spokenCues !== true) return
  void speak(text, { ...voiceOpts(st), ...(opts || {}) })
}

// The session, written as the stations finish.
function writeEvents(run: CircuitRun, events: CircuitEvent[]) {
  const work = events.filter((e) => e.type === 'work')
  const step = events.filter((e) => e.type === 'step').at(-1)
  if (!work.length && !step) return
  useStore.getState().update((s) => {
    const A = s.active
    if (!A || (run.wid != null && A.id !== run.wid)) return
    const entries = A.entries || []
    for (const e of work) {
      const st = run.stations[e.m]
      if (!st) continue
      logStation(entries, st, e.r, { reps: e.reps, w: e.w ?? st.w, sec: e.sec, at: e.to })
    }
    // The station on now is the current exercise, so the screen and the notification show it.
    const now = runStep(run)
    if (now && now.k !== 'prep') {
      const idx = run.stations[now.m]?.idx
      if (idx !== undefined && Number.isInteger(idx) && idx < entries.length) A.cur = idx
    }
  })
}

// Sound, buzz and voice for what just happened, only when it happened now and in front of you.
function feedback(run: CircuitRun, events: CircuitEvent[], now: number) {
  if (!visible()) return
  const snd = sound()
  for (const e of events) {
    if (now - ('at' in e ? e.at : e.to) > FRESH_MS) continue
    if (e.type === 'step') {
      const nm = nameOf(run.stations[e.step.m]?.id)
      if (e.step.k === 'work') {
        beep(snd, 1320, 0.32)
        vibrate([60, 40, 60])
        say(cueWords.work(nm, e.step), { queue: false })
      } else if (e.step.k === 'rest') {
        beep(snd, 660, 0.25)
        vibrate(40)
        say(cueWords.rest(nm, e.step), { queue: false })
      }
    } else if (e.type === 'end') {
      chime(snd, 'chime')
      vibrate([120, 60, 120, 60, 200])
      say(cueWords.end(), { queue: false })
    } else if (e.type === 'split') {
      vibrate(25)
    }
  }
}

export const useCircuit = create<CircuitState>()((set, get) => ({
  run: null, // lib/circuit.js run, or null
  open: false, // the full-screen player is up
  ask: null, // { m } the station the cap caught you in: how many reps did you get?
  result: null, // the saved result of the run that just ended, for the player's last screen

  /** Opens the player on the circuit around entry `idx`: its running clock, or a new one ready to start. */
  openAt(this: void, idx) {
    const A = S()?.active
    const g = circuitUnitAt(A, idx)
    if (!g) return false
    const cur = get().run
    if (cur && !cur.ended && cur.wid === (A?.id ?? null) && cur.sg === g.sg) {
      set({ open: true })
      return true
    }
    set({ run: null, open: true, ask: null, result: null, pending: { idx } })
    return true
  },
  close(this: void) {
    set({ open: false })
  },

  /** Get ready… The rest and hold timers stop: one clock at a time. */
  start(this: void) {
    const A = S()?.active
    const idx = get().pending?.idx ?? get().run?.unit?.[0]
    const g = circuitUnitAt(A, idx)
    if (!g || !A) return
    unlock(sound())
    useUI.getState().stopRest?.()
    useUI.getState().stopWork?.()
    useUI.getState().stopCountIn?.()
    const stations = stationsOf(A.entries, g.unit, (cfg: Parameters<typeof modeOf>[0]) => modeOf(cfg))
    const run = startRun(
      { wid: A.id ?? null, sg: g.sg, unit: g.unit, cfg: g.cfg, stations, roundRest: g.roundRest },
      Date.now(),
    )
    set({ run, open: true, ask: null, result: null, pending: null })
    save(run)

    get().loop()
    say('Get ready')
  },

  apply(this: void, { run, events }, now = Date.now()) {
    if (!run) return
    set({ run })
    save(run)
    if (events.length) {
      writeEvents(run, events)
      feedback(run, events, now)

      const end = events.find((e) => e.type === 'end')
      if (end) {
        // The station the clock caught you in: its reps are asked for before the result is kept.
        const p = run.partial
        if (p && run.stations[p.m]?.mode === 'reps' && (run.cfg.mode === 'amrap' || end.reason === 'stopped'))
          set({ ask: { m: p.m } })
        else get().finish()
      }
    }
  },

  tick(this: void, now = Date.now()) {
    const run = get().run
    if (!run || run.ended || run.paused != null) return
    // 3, 2, 1 before a fixed step ends: short beeps (and the numbers, with the voice on).
    const left = leftOf(run, now)
    const end = stepEndsAt(run) ?? run.capEndsAt
    if (end != null && left != null && left <= 3 && left >= 1 && visible() && lastBeep !== `${end}:${left}`) {
      lastBeep = `${end}:${left}`
      beep(sound(), 880, 0.12)
      if ((runStep(run)?.sec ?? 0) >= 10 || run.capEndsAt) say(String(left), { queue: false })
    }
    const r = tickRun(run, now)
    if (r.events.length) get().apply(r, now)
  },

  loop(this: void) {
    clearInterval(timer ?? undefined)
    timer = setInterval(() => {
      const run = get().run
      if (!run || run.ended) {
        clearInterval(timer ?? undefined)
        timer = null
        return
      }
      get().tick()
    }, TICK_MS)
  },

  done(this: void) {
    const run = get().run
    if (run) {
      unlock(sound())
      get().apply(doneStep(run, Date.now()))
    }
  },
  skip(this: void) {
    const run = get().run
    if (run) get().apply(skipStep(run, Date.now()))
  },
  pause(this: void) {
    const run = get().run
    if (!run || run.paused != null || run.ended) return
    const next = pauseRun(run, Date.now())
    set({ run: next })
    save(next)
  },
  resume(this: void) {
    const run = get().run
    if (!run || run.paused == null) return
    const next = resumeRun(run, Date.now())
    set({ run: next })
    save(next)

    get().loop()
  },
  stop(this: void) {
    const run = get().run
    if (run && !run.ended) get().apply(stopRun(run, Date.now()))
  },

  /** Reps or weight changed on the player, for this station's rounds from now on. */
  adjust(this: void, m, patch) {
    const run = get().run
    if (!run) return
    const cur = stationNow(run, m)
    const adj: { reps?: number; w?: number } = { ...(run.adj?.[m] || {}), ...patch }
    if (patch.reps != null) adj.reps = Math.max(0, Math.min(999, Math.round(patch.reps)))
    if (patch.w != null) adj.w = Math.max(0, Math.round(patch.w * 100) / 100)
    const next = { ...run, adj: { ...run.adj, [m]: adj } }
    if (cur?.reps === adj.reps && cur?.w === adj.w && patch.reps == null && patch.w == null) return
    set({ run: next })
    save(next)
  },

  /** The run is over: the partial station (when asked), the result onto the session, rows owed trimmed. */
  finish(this: void, partialReps = 0) {
    const run = get().run
    if (!run || !run.ended) return
    const ask = get().ask
    const A0 = S()?.active
    const name = A0 ? supersetMeta(A0.entries || [], run.unit, { onTarget: true }).name : ''
    const result = runResult(run, { partialReps: ask ? partialReps : 0, name })
    useStore.getState().update((s) => {
      const A = s.active
      if (!A || (run.wid != null && A.id !== run.wid)) return
      const entries = A.entries || []
      if (ask && run.partial && partialReps > 0) {
        const st = run.stations[ask.m]
        if (st)
          logStation(entries, st, run.partial.r, {
            reps: partialReps,
            w: stationNow(run, ask.m)?.w ?? st.w,
            sec: 0,
            at: run.endedAt,
          })
      }
      trimUnlogged(entries, run.unit)
      // The run/walk ladder moves up after its finished sessions, in the routine it came from,
      // but only once the workout is saved (sheets.tsx doFinishWorkout, applyProgramAdvances):
      // here the step is only noted, so a workout discarded after the run does not count it.
      const first = run.unit[0]
      const rid = run.cfg.mode === 'intervals' && run.cfg.program === 'runwalk'
        ? (first === undefined ? undefined : entries[first]?.rid) || A.routineId || A.routineIds?.[0]
        : null

      const r = rid != null ? (s.routines || []).find((x) => x.id === rid) : null
      const advance = r ? programAdvance(run.cfg, result, rid) : null
      A.circuits = [
        ...(Array.isArray(A.circuits) ? A.circuits : []),
        { ...result, at: run.endedAt, ...(advance ? { advance } : {}) },
      ]
    })
    set({ ask: null, result })
    save(null)
  },

  /** The workout is being finished with the clock still going: it stops, and what was done is kept. */
  wrapUp(this: void) {
    const run = get().run
    if (run && !run.ended) get().apply(stopRun(run, Date.now()))
    if (get().ask) get().finish(0)
    set({ open: false })
  },

  /** Throws the clock away (the workout ended or was discarded under it). */
  reset(this: void) {
    clearInterval(timer ?? undefined)
    timer = null
    set({ run: null, open: false, ask: null, result: null, pending: null })
    save(null)
  },
}))

// Back after a reload: the run of this workout picks up where the clock is.
export function restoreCircuit() {
  const run = load()
  const A = S()?.active
  if (!run || !A || (run.wid != null && A.id !== run.wid)) {
    if (run) save(null)
    return false
  }
  useCircuit.setState({ run })
  // It ended while the page was gone (the reps of the last station were never asked): keep what was done.
  if (run.ended) {
    useCircuit.getState().finish(0)
    return true
  }
  useCircuit.getState().loop()
  useCircuit.getState().tick()
  return true
}

// The workout gone (finished, discarded, another one started): its clock goes too.
let wired = false
export function wireCircuit() {
  if (wired) return
  wired = true

  useStore.subscribe((s, _prev) => {
    const run = useCircuit.getState().run
    if (!run) return
    const A = s.S?.active
    if (!A || (run.wid != null && A.id !== run.wid)) useCircuit.getState().reset()
  })
  if (typeof document !== 'undefined')
    document.addEventListener('visibilitychange', () => {
      if (visible()) useCircuit.getState().tick()
    })
}
