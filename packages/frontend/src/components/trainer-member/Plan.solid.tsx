/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { styles } from '../TrainerMember.styles.ts'
import { createMemo, For, Show } from 'solid-js'
import type { Levels, MemberDetail, ProjectedRoutine } from '../trainer-types.ts'
import { weekOrder } from '../../lib/format.ts'
import { weekdayName } from '../../lib/trainer-core.ts'
import { Button } from '../ui.solid.ts'
import Icon from '../Icon.solid.tsx'

export function Plan(props: {
  plan: NonNullable<MemberDetail['plans']>
  onAssign: (() => void) | null | undefined
  onRemove: ((r: ProjectedRoutine) => void) | null | undefined
  levels: Levels
}) {
  const p = () => props.plan
  const name = (id: string) => p().routines.find((r) => r.id === id)?.name
  const order = createMemo(() => weekOrder(p().weekStart === 0 ? 0 : 1))
  return (
    <>
      <div class="tr-card">
        <div class="tr-card-t">Week plan</div>
        <div class={sx('tr-week-grid', styles.trWeekGrid).class}>
          <For each={order()} keyed={false}>
            {(day) => {
              const ids = createMemo(() => {
                const v = p().week?.[day()]
                return Array.isArray(v) ? v : v ? [v] : []
              })
              return (
                <div class={'tr-day' + (ids().length ? ' on' : '')}>
                  <span class={sx('tr-day-n', styles.trDayN).class}>{weekdayName(day()).slice(0, 3)}</span>
                  <span class="tr-day-r">{ids().map(name).filter(Boolean).join(', ') || 'Rest'}</span>
                </div>
              )
            }}
          </For>
        </div>
        <Show when={!!p().queue}>
          <div class="tr-tile-s">Uses a queue: sessions move to the next free day.</div>
        </Show>
      </div>
      <div class="tr-card">
        <div class="tr-card-t">Routines</div>
        <Show when={!p().routines.length}>
          <p class="tr-empty">No routines yet.</p>
        </Show>
        <For each={p().routines}>
          {(r) => (
            <div class="tr-line">
              <span class={sx('tr-line-t', styles.trLineT).class}>
                {r.name}
                <Show when={r._by}>
                  <span class={sx('tr-badge', styles.trBadge).class}>{`from ${r._by?.name}`}</span>
                </Show>
              </span>
              <span class="tr-line-v muted">{`${r.ex.length} exercises`}</span>
              <Show when={props.onRemove && props.levels?.plans !== 'view' && r.origin?.kind === 'trainer'}>
                <button class="tr-x" onClick={() => props.onRemove?.(r)} aria-label={`Remove ${r.name}`}>
                  <Icon name="xmark" />
                </button>
              </Show>
            </div>
          )}
        </For>
      </div>
      <Show when={props.onAssign}>
        <Button variant="primary" icon="plus" onClick={() => props.onAssign?.()}>
          {props.levels?.plans === 'apply' ? 'Assign a routine' : 'Suggest a routine'}
        </Button>
      </Show>
    </>
  )
}
