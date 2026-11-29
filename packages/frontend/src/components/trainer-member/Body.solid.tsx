/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { styles } from '../TrainerMember.styles.ts'
import { createMemo, For, Show } from 'solid-js'
import type { Levels, MemberDetail } from '../trainer-types.ts'
import { fmtDate, fmtNum } from '../../lib/format.ts'
import { Button } from '../ui.solid.ts'
import { Spark } from './Spark.solid.tsx'

export function Body(props: {
  d: MemberDetail
  onWeigh: (() => void) | null | undefined
  onMeasure: (() => void) | null | undefined
  levels: Levels
}) {
  const bw = createMemo(() => props.d.bodyweight),
    ms = createMemo(() => props.d.measurements)
  return (
    <>
      <Show when={bw()}>
        {(bw) => (
          <div class="tr-card">
            <div class="tr-card-t">Body weight</div>
            <Show when={!bw().entries.length}>
              <p class="tr-empty">No weigh-ins yet.</p>
            </Show>
            <Show when={bw().entries.length > 1}>
              <Spark points={bw().entries.slice(-60)} />
            </Show>
            <For each={bw().entries.slice(-8).reverse()}>
              {(e) => (
                <div class="tr-line">
                  <span class={sx('tr-line-t', styles.trLineT).class}>
                    {fmtDate(e.d)}
                    <Show when={e._by}>
                      <span class={sx('tr-badge', styles.trBadge).class}>{`from ${e._by?.name}`}</span>
                    </Show>
                  </span>
                  <span class="tr-line-v">
                    {fmtNum(e.w)} {props.d.unit}
                  </span>
                </div>
              )}
            </For>
            <Show when={props.onWeigh && props.levels?.bodyweight !== 'view'}>
              <div class="tr-wo-a">
                <Button size="sm" icon="scale" onClick={() => props.onWeigh?.()}>
                  {props.levels?.bodyweight === 'apply' ? 'Log a weigh-in' : 'Suggest a weigh-in'}
                </Button>
              </div>
            </Show>
          </div>
        )}
      </Show>
      <Show when={ms()}>
        {(ms) => (
          <div class="tr-card">
            <div class="tr-card-t">Body measurements</div>
            <Show when={!ms().entries.length}>
              <p class="tr-empty">No check-ins yet.</p>
            </Show>
            <For each={ms().entries.slice(-5).reverse()}>
              {(e) => (
                <div class="tr-line">
                  <span class={sx('tr-line-t', styles.trLineT).class}>{fmtDate(e.d)}</span>
                  <span class="tr-line-v muted">
                    {`${Object.keys(e).filter((k) => k !== 'd' && k !== '_by' && typeof e[k] === 'number').length} values`}
                  </span>
                </div>
              )}
            </For>
            <Show when={props.onMeasure && props.levels?.measurements !== 'view'}>
              <div class="tr-wo-a">
                <Button size="sm" icon="ruler" onClick={() => props.onMeasure?.()}>
                  {props.levels?.measurements === 'apply' ? 'Log a check-in' : 'Suggest a check-in'}
                </Button>
              </div>
            </Show>
          </div>
        )}
      </Show>
    </>
  )
}
