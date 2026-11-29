/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { styles } from '../TrainerMember.styles.ts'
import { createMemo, For, Show } from 'solid-js'
import type { MemberDetail } from '../trainer-types.ts'
import { fmtDate } from '../../lib/format.ts'

export function Notes(props: { d: MemberDetail }) {
  const days = createMemo(() => Object.entries(props.d.notes?.days || {}).sort((a, b) => (a[0] < b[0] ? 1 : -1)))
  return (
    <Show when={!!days().length} fallback={<p class="tr-empty">No notes in the last 90 days.</p>}>
      <div class="tr-card">
        <For each={days()}>
          {([day, n]) => (
            <div class="tr-line">
              <span class={sx('tr-line-t', styles.trLineT).class}>{fmtDate(day)}</span>
              <span class="tr-line-v">{n.text || n.tag}</span>
            </div>
          )}
        </For>
      </div>
    </Show>
  )
}
