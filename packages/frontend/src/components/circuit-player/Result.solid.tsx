/** @jsxImportSource @solidjs/web */
// The run is over: the score, how it compares with last time, the round times, and what the
// stations could ask for next time (one tap writes that into the routine).
import { createMemo, createSignal, For, Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { componentStyles, styles } from '../CircuitPlayer.styles.ts'
import { useStore } from '../../store/useStore.ts'
import type { CircuitRun, CircuitRunResult } from '../../store/useCircuit.ts'
import type { AppState } from '../../lib/domain-types.ts'
import { compareResult, previousResult, stationSuggestions, nextProgram } from '../../lib/circuit.ts'
import { circuitLine, resultLine, compareLine, fmtClock } from '../../lib/circuit-copy.ts'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import { nameOf } from './player-model.ts'

export default function Result(props: { S: AppState; run: CircuitRun; result: CircuitRunResult; close: () => void }) {
  const [applied, setApplied] = createSignal(false)
  const cmp = () => compareLine(compareResult(props.result, previousResult(props.S.workouts, props.result)))
  const sugg = createMemo(() => (props.S.active ? stationSuggestions(props.run, props.S.active.entries) : []))
  const hasRoutine = () => {
    const A = props.S.active
    const first = props.run.unit[0]
    return !!((first === undefined ? undefined : A?.entries[first]?.rid) || A?.routineId || A?.routineIds?.length)
  }
  // A run/walk session that moves the ladder up says so here; the routine itself moves when the
  // workout is saved (lib/circuit.ts applyProgramAdvances), and stays put if it is discarded.
  const nextLevel = () => {
    const from = props.run.cfg
    if (!(from.mode === 'intervals' && from.program === 'runwalk')) return null
    const up = hasRoutine() ? nextProgram(from, props.result) : null
    return up?.mode === 'intervals' && up.program === 'runwalk' && up.level > from.level ? up.level : null
  }
  const apply = () => {
    const run = props.run
    const first = run.unit[0]
    const list = sugg()
    useStore.getState().update((s) => {
      const rid =
        (first === undefined ? undefined : s.active?.entries[first]?.rid) ||
        s.active?.routineId ||
        (s.active?.routineIds || [])[0]
      const r = (s.routines || []).find((x) => x.id === rid)
      if (!r) return
      for (const x of list) {
        const slot = r.ex.find((e) => e.id === x.id && e.sg === run.sg) || r.ex.find((e) => e.id === x.id)
        if (slot) slot[x.field] = x.to
      }
    })
    setApplied(true)
  }
  return (
    <div class="cp-body cp-result">
      <div {...sx('cp-top', componentStyles.cpTop)}>
        <span />
        <span {...sx('cp-top-t', styles.cpTopT)}>{circuitLine(props.run.cfg)}</span>
        <button type="button" class="iconbtn" aria-label="Close" onClick={() => props.close()}>
          <Icon name="xmark" />
        </button>
      </div>
      <div {...sx('cp-result-ico', styles.cpResultIco)} aria-hidden="true">
        <Icon name="checkCircle" />
      </div>
      <h2 {...sx('cp-ready-h', styles.cpReadyH)}>
        {props.result.ended === 'stopped' ? 'Stopped. What you did is saved.' : 'Done and dusted'}
      </h2>
      <div {...sx('cp-score', styles.cpScore)}>{resultLine(props.result)}</div>
      <Show when={cmp()}>
        <p class="cp-ready-s">{cmp()}</p>
      </Show>
      <Show when={nextLevel()}>
        {(level) => (
          <p class="cp-ready-s cp-level-up" data-level-up={level()}>
            <Icon name="figureRun" /> {`Level ${level()} next time`}
          </p>
        )}
      </Show>
      <Show when={props.result.roundTimes.length > 1}>
        <ol class="cp-rounds">
          <For each={props.result.roundTimes}>
            {(s, r) => (
              <li>
                <span>{`Round ${r() + 1}`}</span>
                <span class="cp-num">{fmtClock(s)}</span>
              </li>
            )}
          </For>
        </ol>
      </Show>
      <Show when={sugg().length > 0 && hasRoutine()}>
        <div {...sx('cp-next', styles.cpNext)}>
          <h3 {...sx('cp-next-h', styles.cpNextH)}>Next time</h3>
          <ul class="cp-next-l">
            <For each={sugg()}>
              {(x) => (
                <li>
                  <span>{nameOf(x.id)}</span>
                  <span class="cp-num">
                    {x.field === 'sec' ? `${fmtClock(x.from)} → ${fmtClock(x.to)}` : `${x.from} → ${x.to}`}
                  </span>
                </li>
              )}
            </For>
          </ul>
          <Show
            when={applied()}
            fallback={
              <Button variant="tinted" onClick={apply}>
                Use these next time
              </Button>
            }
          >
            <p class="cp-ready-s">
              <Icon name="check" /> Routine updated
            </p>
          </Show>
        </div>
      </Show>
      <Button variant="primary" onClick={() => props.close()}>
        Back to the workout
      </Button>
    </div>
  )
}
