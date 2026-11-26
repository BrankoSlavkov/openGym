/** @jsxImportSource @solidjs/web */
// The clock running: the time as large as the phone allows inside the ring, the station you are on
// (or, in a rest, the one coming) with its animation, what comes after, and three buttons a sweaty
// thumb can find: Pause, Done, Skip.
import { createEffect, createMemo, createSignal, Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { componentStyles, styles } from '../CircuitPlayer.styles.ts'
import { useCircuit, type CircuitRun } from '../../store/useCircuit.ts'
import type { AppState } from '../../lib/domain-types.ts'
import { roundLabel, fmtClock } from '../../lib/circuit-copy.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { Media } from '../../shell/react-parts.ts'
import Icon from '../Icon.solid.tsx'
import Ring from './Ring.solid.tsx'
import VoiceToggle from './VoiceToggle.solid.tsx'
import { nameOf, runningView, targetLine, type RunningView } from './player-model.ts'

const circuit = () => useCircuit.getState()

function Station(props: { S: AppState; run: CircuitRun; v: RunningView }) {
  const ex = createMemo(() => props.v.ex)
  return (
    <section {...sx('cp-station', styles.cpStation)} aria-label={props.v.showRest ? 'Up next' : props.v.focusName}>
      <Show when={props.v.showRest}>
        <span class="cp-kicker">Up next</span>
      </Show>
      <Show when={ex()}>
        {(e) => (
          <div {...sx('cp-media', componentStyles.cpMedia)}>
            <ReactIsland component={Media} props={{ ex: e(), compact: true }} />
          </div>
        )}
      </Show>
      <h2 {...sx('cp-name', styles.cpName)}>{props.v.focusName}</h2>
      <Show
        when={props.v.repsStation}
        fallback={
          <span {...sx('cp-target', styles.cpTarget)}>
            {props.v.focus.k === 'work' && props.v.focus.sec != null && props.v.focusSt?.mode !== 'reps'
              ? fmtClock(props.v.focus.sec)
              : targetLine(props.S, props.run.stations[props.v.focus.m], props.v.focusSt)}
          </span>
        }
      >
        <div {...sx('cp-reps', styles.cpReps)}>
          <button
            type="button"
            class="cp-round-btn"
            aria-label="Fewer reps"
            onClick={() => circuit().adjust(props.v.step.m, { reps: (props.v.st?.reps || 0) - 1 })}
          >
            <Icon name="minus" />
          </button>
          <span {...sx('cp-target', styles.cpTarget)}>{targetLine(props.S, props.v.base, props.v.st)}</span>
          <button
            type="button"
            class="cp-round-btn"
            aria-label="More reps"
            onClick={() => circuit().adjust(props.v.step.m, { reps: (props.v.st?.reps || 0) + 1 })}
          >
            <Icon name="plus" />
          </button>
        </div>
      </Show>
      <Show when={props.v.emomDone}>
        <span {...sx('cp-cap', styles.cpCap)}>Nice. The rest of the minute is yours.</span>
      </Show>
    </section>
  )
}

export default function Running(props: { S: AppState; run: CircuitRun; close: () => void }) {
  const running = () => props.run.paused == null && !props.run.ended
  const [now, setNow] = createSignal(Date.now())
  createEffect(running, (on) => {
    if (!on) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(id)
  })
  // While held, the clock reads the moment it was paused (lib/circuit.ts), so `now` may rest.
  const view = createMemo(() => runningView(props.run, now()))
  const paused = () => props.run.paused != null
  return (
    <Show when={view()}>
      {(v) => (
        <div class={'cp-body cp-run is-' + v().phase}>
          <div {...sx('cp-top', componentStyles.cpTop)}>
            <button type="button" class="iconbtn" aria-label="Close" onClick={() => props.close()}>
              <Icon name="chevronDown" />
            </button>
            <span {...sx('cp-top-t', styles.cpTopT)}>
              {roundLabel(
                props.run.cfg,
                v().step.k === 'work' ? v().step : v().focus.k === 'work' ? v().focus : v().step,
                props.run.stations.length,
              )}
            </span>
            <VoiceToggle />
          </div>
          <div {...sx('cp-clock', styles.cpClock)} role="timer" aria-live="off">
            <Ring frac={v().frac} phase={v().phase} />
            <div {...sx('cp-clock-in', styles.cpClockIn)}>
              <span {...sx('cp-word', styles.cpWord)}>{paused() ? 'Paused' : v().word}</span>
              <span class="cp-time cp-num">{v().clock}</span>
              <Show when={v().capLine}>
                <span {...sx('cp-cap', styles.cpCap)}>{v().capLine}</span>
              </Show>
            </div>
          </div>
          {/* A screen reader hears the step change, not every second. */}
          <span class="vh" aria-live="polite">
            {v().word} {v().focusName}
          </span>
          <Station S={props.S} run={props.run} v={v()} />
          <Show when={v().after}>
            {(after) => (
              <div {...sx('cp-after', componentStyles.cpAfter)}>
                <span class="cp-kicker">Then</span>
                <span>{nameOf(props.run.stations[after().m]?.id)}</span>
              </div>
            )}
          </Show>
          <div class="cp-ctrl">
            <button
              type="button"
              {...sx('cp-side', styles.cpSide)}
              onClick={() => (paused() ? circuit().resume() : circuit().pause())}
            >
              <Icon name={paused() ? 'play' : 'pause'} />
              <span>{paused() ? 'Resume' : 'Pause'}</span>
            </button>
            <button type="button" class="cp-main" disabled={paused()} onClick={() => circuit().done()}>
              <Icon name={v().doneIcon} />
              <span>{v().doneLabel}</span>
            </button>
            <button
              type="button"
              {...sx('cp-side', styles.cpSide)}
              disabled={paused()}
              onClick={() => circuit().skip()}
            >
              <Icon name="skipForward" />
              <span>Skip</span>
            </button>
          </div>
          <button type="button" {...sx('cp-stop', styles.cpStop)} onClick={() => circuit().stop()}>
            Stop the clock
          </button>
        </div>
      )}
    </Show>
  )
}
