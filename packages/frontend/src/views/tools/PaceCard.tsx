/** @jsxImportSource @solidjs/web */
// Pace (Tools): pace and speed from a distance and a time, and the race times at that pace.
import { createMemo, createSignal, For, Show, untrack, type Accessor } from 'solid-js'
import { fmtNum } from '../../lib/format.ts'
import { distUnitOf, distLabel } from '../../lib/distance.ts'
import { pace, timeAt, RACES, fmtClock, parseClock } from '../../lib/calculators.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Stepper, TextField } from '../../components/ui.solid.ts'
import { componentStyles, styles } from '../Tools.styles.ts'
import { MI_KM, RACE_NAME } from './tools-model.ts'
import type { AppState } from '../../lib/domain-types.ts'

export default function PaceCard(props: { S: Accessor<AppState> }) {
  const du = createMemo(() => distUnitOf(props.S()))
  const [dist, setDist] = createSignal(untrack(() => (du() === 'mi' ? 3.1 : 5)))
  const [time, setTime] = createSignal('25:00')
  const sec = createMemo(() => parseClock(time()))
  const p = createMemo(() => pace(dist(), sec()))
  const perKm = createMemo(() => {
    const v = p()
    return v ? (du() === 'mi' ? v.secPer / MI_KM : v.secPer) : null
  })
  return (
    <section class="card tools-card" aria-labelledby="tools-pace">
      <h2 id="tools-pace" {...sx('tools-h', componentStyles.toolsH)}>
        <Icon name="figureRun" />
        Pace
      </h2>
      <div class="row cfgrow" style={{ 'margin-bottom': '8px', 'align-items': 'flex-end' }}>
        <Stepper
          label={`Distance (${distLabel(du())})`}
          value={dist()}
          step={du() === 'mi' ? 0.1 : 0.5}
          onChange={(v) => setDist(v)}
        />
        <label {...sx('tools-time', componentStyles.toolsTime)}>
          <span class="stp-l">Time</span>
          <TextField
            inputmode="numeric"
            value={time()}
            onInput={(e) => setTime(e.currentTarget.value)}
            placeholder="25:00"
            aria-invalid={sec() == null ? 'true' : 'false'}
          />
        </label>
      </div>
      <div {...sx('tools-result', styles.toolsResult)} aria-live="polite">
        <span {...sx('tools-big', styles.toolsBig)}>
          {p() ? fmtClock(p()?.secPer ?? 0) + ' /' + distLabel(du()) : '–'}
        </span>
        <span class="small dim">
          {p()
            ? fmtNum(p()?.speed ?? 0) + ' ' + (du() === 'mi' ? 'mph' : 'km/h')
            : 'Type a time like 25:00 or 1:45:00.'}
        </span>
      </div>
      <Show when={perKm()}>
        {(km) => (
          <table class="reptable tools-table" style={{ 'margin-top': '8px' }}>
            <tbody>
              <For each={RACES}>
                {(r) => (
                  <tr>
                    <th scope="row">{RACE_NAME[r.id] ?? r.id}</th>
                    <td class="dim">{fmtClock(timeAt(r.km, km()))}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        )}
      </Show>
    </section>
  )
}
