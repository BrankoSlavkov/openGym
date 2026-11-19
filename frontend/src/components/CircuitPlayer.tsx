// The circuit player (lib/circuit.js, store/useCircuit.js): the whole screen for one clock. The
// timer as large as the phone allows, the station you are on with its animation, what comes
// next, and three buttons a sweaty thumb can find: Pause, Done, Skip. Opened from the circuit's
// card in the workout; it can be closed and opened again while the clock keeps running.
import { componentStyles } from './CircuitPlayer.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './CircuitPlayer.styles.ts'
import { useEffect, useState, useRef } from 'react'
import { useStore } from '../store/useStore.ts'
import { useCircuit } from '../store/useCircuit.ts'
import type { CircuitRun, CircuitRunResult } from '../store/useCircuit.ts'
import type { AppState } from '../lib/domain-types.ts'
import type { RunStep } from '../lib/circuit.ts'
import { EXIDX } from '../lib/exercises.ts'
import { exerciseNameText, fmtNum } from '../lib/format.ts'
import { viewRow, exUnitOf } from '../lib/ex-unit.ts'
import {
  runStep,
  stepEndsAt,
  leftOf,
  nextWorkAfter,
  stationNow,
  stationSuggestions,
  compareResult,
  previousResult,
  plannedLength,
  stepAt,
  nextProgram,
} from '../lib/circuit.ts'
import { circuitLine, roundLabel, resultLine, compareLine, fmtClock } from '../lib/circuit-copy.ts'
import { useWakeLock } from '../lib/wakelock.ts'
import { circuitUnitAt } from '../store/useCircuit.ts'
import { stationsOf } from '../lib/circuit.ts'
import { modeOf, fmtMetres } from '../lib/history.ts'
import Media, { Thumb } from './Media.tsx'
import Icon from './Icon.tsx'
import { Button } from './ui.tsx'

type PlayerProps = { S: AppState; close: () => void }
type Station = CircuitRun['stations'][number]

const nameOf = (id: string | undefined) => {
  const ex = id == null ? undefined : EXIDX[id]
  return ex ? exerciseNameText(ex) : String(id ?? '')
}

/** "12 reps · 20 kg", "0:30", "2 min": what one round of a station asks for. */
function targetLine(S: AppState, st?: Station, now?: Station | null) {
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

// The ring: a full circle is the step, the arc what is left of it. Updated with the clock.
function Ring({ frac, phase }: { frac: number | null; phase: RunStep['k'] }) {
  const R = 46,
    C = 2 * Math.PI * R
  return (
    <svg
      className={'cp-ring ' + stylex.props(componentStyles.cpRing).className}
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <circle cx="50" cy="50" r={R} className={'cp-ring-bg ' + stylex.props(styles.cpRingBg).className} />
      {frac != null && (
        <circle
          cx="50"
          cy="50"
          r={R}
          className={'cp-ring-fg ' + phase}
          strokeDasharray={C}
          strokeDashoffset={C * (1 - Math.max(0, Math.min(1, frac)))}
        />
      )}
    </svg>
  )
}

function useNow(running: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(id)
  }, [running])
  return running ? now : Date.now()
}

function VoiceToggle() {
  const on = useStore((s) => s.S.spokenCues === true)
  return (
    <button
      type="button"
      className="iconbtn cp-voice"
      aria-pressed={on}
      aria-label="Spoken cues"
      title="Spoken cues"
      onClick={() =>
        useStore.getState().update((s) => {
          s.spokenCues = !on
        })
      }
    >
      <Icon name="speaker" />
      {!on && <span className={'cp-voice-off ' + stylex.props(styles.cpVoiceOff).className} aria-hidden="true" />}
    </button>
  )
}

function Ready({ S, close }: PlayerProps) {
  const pending = useCircuit((s) => s.pending)
  const A = S.active
  const g = circuitUnitAt(A, pending?.idx)
  if (!g || !A) return null
  const stations = stationsOf(A.entries, g.unit, (cfg) => modeOf(cfg))
  const cfg = { ...g.cfg, roundRest: g.roundRest }
  const len = plannedLength(cfg, stations)
  const last = previousResult(S.workouts, { mode: g.cfg.mode, ids: stations.map((s) => s.id) })
  return (
    <div className="cp-body cp-ready">
      <div className={'cp-top ' + stylex.props(componentStyles.cpTop).className}>
        <button type="button" className="iconbtn" aria-label="Close" onClick={close}>
          <Icon name="xmark" />
        </button>
        <span className={'cp-top-t ' + stylex.props(styles.cpTopT).className}>{circuitLine(g.cfg)}</span>
        <VoiceToggle />
      </div>
      <h2 className={'cp-ready-h ' + stylex.props(styles.cpReadyH).className}>Ready when you are</h2>
      {len != null && <p className="cp-ready-s">{`${fmtClock(len + 10)} on the clock, get ready included`}</p>}
      {last && <p className="cp-ready-s">{`Last time: ${resultLine(last)}`}</p>}
      <ol className={'cp-stations ' + stylex.props(styles.cpStations).className}>
        {stations.map((st, m) => (
          <li key={m} className="cp-st">
            <Thumb ex={(st.id === undefined ? undefined : EXIDX[st.id]) || { id: st.id, n: st.id }} />
            <span className={'cp-st-m ' + stylex.props(styles.cpStM).className}>
              <span className={'cp-st-n ' + stylex.props(styles.cpStN).className}>{nameOf(st.id)}</span>
              <span className={'cp-st-s ' + stylex.props(styles.cpStS).className}>
                {st.mode === 'time' && ['intervals', 'emom'].includes(g.cfg.mode) ? '' : targetLine(S, st)}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <div className={'cp-ready-go ' + stylex.props(componentStyles.cpReadyGo).className}>
        <Button variant="primary" icon="play" onClick={() => useCircuit.getState().start()}>
          Start the clock
        </Button>
      </div>
    </div>
  )
}

function Ask({ run, m }: { run: CircuitRun; m: number }) {
  const st = run.stations[m]
  const [reps, setReps] = useState(0)
  return (
    <div className="cp-body cp-ask">
      <h2 className={'cp-ready-h ' + stylex.props(styles.cpReadyH).className}>Time!</h2>
      <p className="cp-ready-s">{`How many reps of ${nameOf(st?.id)} did you get in?`}</p>
      <div className={'cp-ask-n ' + stylex.props(styles.cpAskN).className} aria-live="polite">
        {reps}
      </div>
      <div className={'cp-ask-row ' + stylex.props(componentStyles.cpAskRow).className}>
        <button
          type="button"
          className="cp-round-btn"
          aria-label="Fewer reps"
          onClick={() => setReps((r) => Math.max(0, r - 1))}
        >
          <Icon name="minus" />
        </button>
        <button
          type="button"
          className="cp-round-btn"
          aria-label="More reps"
          onClick={() => setReps((r) => Math.min(999, r + 1))}
        >
          <Icon name="plus" />
        </button>
      </div>
      <Button variant="primary" onClick={() => useCircuit.getState().finish(reps)}>
        Save
      </Button>
    </div>
  )
}

function Result({ S, run, result, close }: PlayerProps & { run: CircuitRun; result: CircuitRunResult }) {
  const [applied, setApplied] = useState(false)
  const update = useStore((s) => s.update)
  const A = S.active
  const last = previousResult(S.workouts, result)
  const cmp = compareLine(compareResult(result, last))
  const sugg = A ? stationSuggestions(run, A.entries) : []
  const first = run.unit[0]
  const apply = () => {
    update((s) => {
      const rid = (first === undefined ? undefined : s.active?.entries[first]?.rid) || s.active?.routineId || (s.active?.routineIds || [])[0]
      const r = (s.routines || []).find((x) => x.id === rid)
      if (!r) return
      for (const x of sugg) {
        const slot = r.ex.find((e) => e.id === x.id && e.sg === run.sg) || r.ex.find((e) => e.id === x.id)
        if (slot) slot[x.field] = x.to
      }
    })
    setApplied(true)
  }
  const hasRoutine = !!((first === undefined ? undefined : A?.entries[first]?.rid) || A?.routineId || A?.routineIds?.length)
  // A run/walk session that moves the ladder up says so here; the routine itself moves when the
  // workout is saved (lib/circuit.js applyProgramAdvances), and stays put if it is discarded.
  const from = run.cfg
  const up = hasRoutine && from.mode === 'intervals' && from.program === 'runwalk' ? nextProgram(from, result) : null
  const nextLevel = from.mode === 'intervals' && from.program === 'runwalk' &&
    up?.mode === 'intervals' && up.program === 'runwalk' && up.level > from.level
    ? up.level
    : null
  return (
    <div className="cp-body cp-result">
      <div className={'cp-top ' + stylex.props(componentStyles.cpTop).className}>
        <span />
        <span className={'cp-top-t ' + stylex.props(styles.cpTopT).className}>{circuitLine(run.cfg)}</span>
        <button type="button" className="iconbtn" aria-label="Close" onClick={close}>
          <Icon name="xmark" />
        </button>
      </div>
      <div className={'cp-result-ico ' + stylex.props(styles.cpResultIco).className} aria-hidden="true">
        <Icon name="checkCircle" />
      </div>
      <h2 className={'cp-ready-h ' + stylex.props(styles.cpReadyH).className}>
        {result.ended === 'stopped' ? 'Stopped. What you did is saved.' : 'Done and dusted'}
      </h2>
      <div className={'cp-score ' + stylex.props(styles.cpScore).className}>{resultLine(result)}</div>
      {cmp && <p className="cp-ready-s">{cmp}</p>}
      {nextLevel && (
        <p className="cp-ready-s cp-level-up" data-level-up={nextLevel}>
          <Icon name="figureRun" /> {`Level ${nextLevel} next time`}
        </p>
      )}
      {result.roundTimes.length > 1 && (
        <ol className="cp-rounds">
          {result.roundTimes.map((s, r) => (
            <li key={r}>
              <span>{`Round ${r + 1}`}</span>
              <span className="cp-num">{fmtClock(s)}</span>
            </li>
          ))}
        </ol>
      )}
      {sugg.length > 0 && hasRoutine && (
        <div className={'cp-next ' + stylex.props(styles.cpNext).className}>
          <h3 className={'cp-next-h ' + stylex.props(styles.cpNextH).className}>Next time</h3>
          <ul className="cp-next-l">
            {sugg.map((x) => (
              <li key={x.idx}>
                <span>{nameOf(x.id)}</span>
                <span className="cp-num">
                  {x.field === 'sec' ? `${fmtClock(x.from)} → ${fmtClock(x.to)}` : `${x.from} → ${x.to}`}
                </span>
              </li>
            ))}
          </ul>
          {applied ? (
            <p className="cp-ready-s">
              <Icon name="check" /> Routine updated
            </p>
          ) : (
            <Button variant="tinted" onClick={apply}>
              Use these next time
            </Button>
          )}
        </div>
      )}
      <Button variant="primary" onClick={close}>
        Back to the workout
      </Button>
    </div>
  )
}

function Running({ S, run, close }: PlayerProps & { run: CircuitRun }) {
  const now = useNow(run.paused == null && !run.ended)
  const step = runStep(run)
  const c = useCircuit.getState()
  if (!step) return null
  const end = stepEndsAt(run)
  const left = leftOf(run, now)
  const st = stationNow(run, step.m)
  const base = run.stations[step.m]
  const emomDone = step.emom && run.split
  const phase = step.k === 'prep' ? 'prep' : step.k === 'rest' || emomDone ? 'rest' : 'work'
  const showRest = phase !== 'work'
  // The station on now; in a rest or get ready, the one coming.
  const upNext = nextWorkAfter(run.cfg, run.stations, run.i)
  // In a rest (an EMOM interval you finished counts as one) the screen is about what comes next.
  const ahead = showRest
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
  const repsStation = !ahead && step.k === 'work' && base?.mode === 'reps'
  const doneLabel = step.k === 'work' ? (emomDone ? 'Next now' : 'Done') : 'Go now'
  return (
    <div className={'cp-body cp-run is-' + phase}>
      <div className={'cp-top ' + stylex.props(componentStyles.cpTop).className}>
        <button type="button" className="iconbtn" aria-label="Close" onClick={close}>
          <Icon name="chevronDown" />
        </button>
        <span className={'cp-top-t ' + stylex.props(styles.cpTopT).className}>
          {roundLabel(run.cfg, step.k === 'work' ? step : focus.k === 'work' ? focus : step, run.stations.length)}
        </span>
        <VoiceToggle />
      </div>
      <div className={'cp-clock ' + stylex.props(styles.cpClock).className} role="timer" aria-live="off">
        <Ring frac={frac} phase={phase} />
        <div className={'cp-clock-in ' + stylex.props(styles.cpClockIn).className}>
          <span className={'cp-word ' + stylex.props(styles.cpWord).className}>
            {run.paused != null ? 'Paused' : word}
          </span>
          <span className="cp-time cp-num">{clock}</span>
          {capLeft != null && end != null && (
            <span className={'cp-cap ' + stylex.props(styles.cpCap).className}>
              {`${fmtClock(capLeft)} left on the clock`}
            </span>
          )}
        </div>
      </div>
      {/* A screen reader hears the step change, not every second. */}
      <span className="vh" aria-live="polite">
        {word} {nameOf(focusSt?.id)}
      </span>
      <section
        className={'cp-station ' + stylex.props(styles.cpStation).className}
        aria-label={showRest ? 'Up next' : nameOf(focusSt?.id)}
      >
        {showRest && <span className="cp-kicker">Up next</span>}
        {ex && (
          <div className={'cp-media ' + stylex.props(componentStyles.cpMedia).className}>
            <Media ex={ex} compact />
          </div>
        )}
        <h2 className={'cp-name ' + stylex.props(styles.cpName).className}>{nameOf(focusSt?.id)}</h2>
        {repsStation ? (
          <div className={'cp-reps ' + stylex.props(styles.cpReps).className}>
            <button
              type="button"
              className="cp-round-btn"
              aria-label="Fewer reps"
              onClick={() => c.adjust(step.m, { reps: (st?.reps || 0) - 1 })}
            >
              <Icon name="minus" />
            </button>
            <span className={'cp-target ' + stylex.props(styles.cpTarget).className}>{targetLine(S, base, st)}</span>
            <button
              type="button"
              className="cp-round-btn"
              aria-label="More reps"
              onClick={() => c.adjust(step.m, { reps: (st?.reps || 0) + 1 })}
            >
              <Icon name="plus" />
            </button>
          </div>
        ) : (
          <span className={'cp-target ' + stylex.props(styles.cpTarget).className}>
            {focus.k === 'work' && focus.sec != null && focusSt?.mode !== 'reps'
              ? fmtClock(focus.sec)
              : targetLine(S, run.stations[focus.m], focusSt)}
          </span>
        )}
        {emomDone && (
          <span className={'cp-cap ' + stylex.props(styles.cpCap).className}>
            Nice. The rest of the minute is yours.
          </span>
        )}
      </section>
      {after && (
        <div className={'cp-after ' + stylex.props(componentStyles.cpAfter).className}>
          <span className="cp-kicker">Then</span>
          <span>{nameOf(run.stations[after.m]?.id)}</span>
        </div>
      )}
      <div className="cp-ctrl">
        {run.paused != null ? (
          <button
            type="button"
            className={'cp-side ' + stylex.props(styles.cpSide).className}
            onClick={() => c.resume()}
          >
            <Icon name="play" />
            <span>Resume</span>
          </button>
        ) : (
          <button
            type="button"
            className={'cp-side ' + stylex.props(styles.cpSide).className}
            onClick={() => c.pause()}
          >
            <Icon name="pause" />
            <span>Pause</span>
          </button>
        )}
        <button type="button" className="cp-main" disabled={run.paused != null} onClick={() => c.done()}>
          <Icon name={step.k === 'work' && !emomDone ? 'check' : 'skipForward'} />
          <span>{doneLabel}</span>
        </button>
        <button
          type="button"
          className={'cp-side ' + stylex.props(styles.cpSide).className}
          disabled={run.paused != null}
          onClick={() => c.skip()}
        >
          <Icon name="skipForward" />
          <span>Skip</span>
        </button>
      </div>
      <button type="button" className={'cp-stop ' + stylex.props(styles.cpStop).className} onClick={() => c.stop()}>
        Stop the clock
      </button>
    </div>
  )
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

export default function CircuitPlayer() {
  const open = useCircuit((s) => s.open)
  const run = useCircuit((s) => s.run)
  const ask = useCircuit((s) => s.ask)
  const result = useCircuit((s) => s.result)
  const S = useStore((s) => s.S)
  const close = () => useCircuit.getState().close()
  const box = useRef<HTMLDivElement>(null)
  const running = !!run && !run.ended && run.paused == null
  // The screen stays on while the clock runs in front of you.
  useWakeLock(open && running)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    box.current?.focus?.()
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  if (!open || (!S?.active && !result)) return null
  return (
    <div
      ref={box}
      className={'cp-screen ' + stylex.props(styles.cpScreen).className}
      role="dialog"
      aria-modal="true"
      aria-label="Circuit timer"
      tabIndex={-1}
    >
      {ask && run ? (
        <Ask run={run} m={ask.m} />
      ) : result && run ? (
        <Result S={S} run={run} result={result} close={close} />
      ) : run && !run.ended ? (
        <Running S={S} run={run} close={close} />
      ) : (
        <Ready S={S} close={close} />
      )}
    </div>
  )
}
