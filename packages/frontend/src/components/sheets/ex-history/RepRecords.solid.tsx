/** @jsxImportSource @solidjs/web */
// The rep-record table of the history sheet (gm-live 1.4.5, lib/set-records.ts): the heaviest for 1
// to 12 reps with its date, and greyed beside it what the best estimated 1RM says is possible for
// that many. Rows with nothing logged and nothing estimated stay out; "possible" is shown only where
// it is more than what you have done. migration-plan.md, B4.
import { createMemo, For, Show } from 'solid-js'
import { fmtDate, fmtNum } from '../../../lib/format.ts'
import type { RepRecordRow } from '../../../lib/set-records.ts'

export default function RepRecords(props: { rows: RepRecordRow[]; unit?: string; assisted: boolean }) {
  const shown = createMemo(() => props.rows.filter((r) => r.best || r.possible))
  const possibleOf = (r: RepRecordRow) =>
    !props.assisted && r.possible && (!r.best || r.possible > r.best.w)
      ? `${r.r} × ${fmtNum(r.possible)} ${props.unit}`
      : ''
  return (
    <Show when={shown().length > 0}>
      <h4 class="sec">Rep records</h4>
      <table class="reptable">
        <thead>
          <tr>
            <th scope="col">Reps</th>
            <th scope="col">Best</th>
            <th scope="col">{props.assisted ? '' : 'Possible'}</th>
          </tr>
        </thead>
        <tbody>
          <For each={shown()}>
            {(r) => (
              <tr>
                <th scope="row">{r.r}</th>
                <td>
                  <Show when={r.best} fallback={<span class="dim">–</span>}>
                    {(best) => (
                      <>
                        <b>
                          {fmtNum(best().w)} {props.unit}
                        </b>{' '}
                        <span class="dim">{fmtDate(best().d ?? '', true)}</span>
                      </>
                    )}
                  </Show>
                </td>
                <td class="dim">{possibleOf(r)}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
      <Show when={!props.assisted && shown().some((r) => r.possible)}>
        <div class="small dim" style={{ 'margin-top': '4px' }}>
          Possible: what your best estimated 1RM says you could do for that many reps.
        </div>
      </Show>
    </Show>
  )
}
