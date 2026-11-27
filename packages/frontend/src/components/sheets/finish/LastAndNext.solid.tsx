/** @jsxImportSource @solidjs/web */
// The finish summary's "Last time and next time" and its "Cardio" (migration-plan.md, B5; rows
// from finish-lines.ts). Rows are keyed by place: a store tick redraws their text, not the rows.
import { createMemo, For, Show } from 'solid-js'
import type { ProfileState } from '../../../store/useStore.ts'
import type { Workout } from '../../../lib/domain-types.ts'
import Icon from '../../Icon.solid.tsx'
import { cardioLines, compareLines } from './finish-lines.ts'

export function LastAndNext(props: { st: ProfileState; w: Workout }) {
  const rows = createMemo(() => compareLines(props.st, props.w))
  return (
    <Show when={rows().length}>
      <div style={{ 'text-align': 'start', 'margin-bottom': '14px' }}>
        <h4 class="sec">Last time and next time</h4>
        <div class="list">
          <For each={rows()} keyed={false}>
            {(row) => (
              <div class="item" style={{ display: 'block' }}>
                <div class="row between" style={{ gap: '8px' }}>
                  <span class={'tt ' + row().nameClass} style={{ 'font-weight': 600 }}>
                    {row().name}
                  </span>
                  <Show when={row().trend} fallback={<span class="tag nocap">First time</span>}>
                    {(tr) => (
                      <span style={{ color: tr().color, display: 'inline-flex' }} aria-label={tr().label}>
                        <Icon name={tr().icon} />
                      </span>
                    )}
                  </Show>
                </div>
                <div class="small">{row().today}</div>
                <Show when={row().last}>{(t) => <div class="small dim">{t()}</div>}</Show>
                <Show when={row().next}>{(t) => <div class="small accent">{t()}</div>}</Show>
                <Show when={row().nextHold}>{(t) => <div class="small accent">{t()}</div>}</Show>
              </div>
            )}
          </For>
        </div>
      </div>
    </Show>
  )
}

export function CardioDone(props: { st: ProfileState; w: Workout }) {
  const rows = createMemo(() => cardioLines(props.st, props.w))
  return (
    <Show when={rows().length}>
      <div style={{ 'text-align': 'start', 'margin-bottom': '14px' }}>
        <h4 class="sec">Cardio</h4>
        <div class="list">
          <For each={rows()} keyed={false}>
            {(row) => (
              <div class="item" style={{ display: 'block' }}>
                <span class={'tt ' + row().nameClass} style={{ 'font-weight': 600 }}>
                  {row().name}
                </span>
                <div class="small">{row().sets}</div>
              </div>
            )}
          </For>
        </div>
      </div>
    </Show>
  )
}
