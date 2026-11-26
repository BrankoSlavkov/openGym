/** @jsxImportSource @solidjs/web */
// Before the clock starts: what the circuit is, how long it takes, last time's score, the stations
// in order, and Start the clock.
import { createMemo, For, Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { componentStyles, styles } from '../CircuitPlayer.styles.ts'
import { useCircuit, circuitUnitAt } from '../../store/useCircuit.ts'
import type { AppState } from '../../lib/domain-types.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { plannedLength, previousResult, stationsOf } from '../../lib/circuit.ts'
import { circuitLine, resultLine, fmtClock } from '../../lib/circuit-copy.ts'
import { modeOf } from '../../lib/history.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { Thumb } from '../../shell/react-parts.ts'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import VoiceToggle from './VoiceToggle.solid.tsx'
import { nameOf, targetLine } from './player-model.ts'

export default function Ready(props: { S: AppState; close: () => void }) {
  const pending = useCircuit.select((s) => s.pending)
  const plan = createMemo(() => {
    const A = props.S.active
    const g = circuitUnitAt(A, pending()?.idx)
    if (!g || !A) return null
    const stations = stationsOf(A.entries, g.unit, (cfg) => modeOf(cfg))
    return {
      g,
      stations,
      len: plannedLength({ ...g.cfg, roundRest: g.roundRest }, stations),
      last: previousResult(props.S.workouts, { mode: g.cfg.mode, ids: stations.map((s) => s.id) }),
    }
  })
  return (
    <Show when={plan()}>
      {(p) => (
        <div class="cp-body cp-ready">
          <div {...sx('cp-top', componentStyles.cpTop)}>
            <button type="button" class="iconbtn" aria-label="Close" onClick={() => props.close()}>
              <Icon name="xmark" />
            </button>
            <span {...sx('cp-top-t', styles.cpTopT)}>{circuitLine(p().g.cfg)}</span>
            <VoiceToggle />
          </div>
          <h2 {...sx('cp-ready-h', styles.cpReadyH)}>Ready when you are</h2>
          <Show when={p().len != null}>
            <p class="cp-ready-s">{`${fmtClock((p().len ?? 0) + 10)} on the clock, get ready included`}</p>
          </Show>
          <Show when={p().last}>{(last) => <p class="cp-ready-s">{`Last time: ${resultLine(last())}`}</p>}</Show>
          <ol {...sx('cp-stations', styles.cpStations)}>
            <For each={p().stations}>
              {(st) => (
                <li class="cp-st">
                  <ReactIsland
                    component={Thumb}
                    props={{ ex: (st.id === undefined ? undefined : EXIDX[st.id]) || { id: st.id, n: st.id } }}
                  />
                  <span {...sx('cp-st-m', styles.cpStM)}>
                    <span {...sx('cp-st-n', styles.cpStN)}>{nameOf(st.id)}</span>
                    <span {...sx('cp-st-s', styles.cpStS)}>
                      {st.mode === 'time' && ['intervals', 'emom'].includes(p().g.cfg.mode)
                        ? ''
                        : targetLine(props.S, st)}
                    </span>
                  </span>
                </li>
              )}
            </For>
          </ol>
          <div {...sx('cp-ready-go', componentStyles.cpReadyGo)}>
            <Button variant="primary" icon="play" onClick={() => useCircuit.getState().start()}>
              Start the clock
            </Button>
          </div>
        </div>
      )}
    </Show>
  )
}
