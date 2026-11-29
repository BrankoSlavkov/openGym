/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { styles } from '../TrainerMember.styles.ts'
import { createMemo, For, Show } from 'solid-js'
import type { MemberDetail } from '../trainer-types.ts'
import { fmtDate } from '../../lib/format.ts'
import { changeLines } from '../../lib/trainer-core.ts'
import Icon from '../Icon.solid.tsx'

const SUGGESTION_STATUS: Record<string, string> = {
  open: 'Waiting for an answer',
  accepted: 'Taken',
  declined: 'Not taken',
  expired: 'Lapsed',
}

export function Activity(props: { d: MemberDetail }) {
  const rows = createMemo(() =>
    [
      ...(props.d.changes || []).map((c) => ({
        at: c.at,
        icon: 'pencil',
        text: changeLines(c.summary, props.d.unit).join(', '),
        sub: c.undoneAt ? 'Undone by them' : 'Changed directly',
      })),
      ...(props.d.suggestions || []).map((s) => ({
        at: s.at,
        icon: 'lightbulb',
        text: changeLines(s.summary, props.d.unit).join(', '),
        sub: (s.status ? SUGGESTION_STATUS[s.status] : undefined) || s.status,
      })),
    ].sort((a, b) => b.at - a.at),
  )
  return (
    <Show
      when={!!rows().length}
      fallback={<p class="tr-empty">Nothing from you yet. Assign a routine or leave a comment.</p>}
    >
      <div class="tr-card">
        <For each={rows()}>
          {(r) => (
            <div class="tr-line">
              <span class={sx('tr-line-t', styles.trLineT).class}>
                <Icon name={r.icon} class={sx('tr-line-i', styles.trLineI).class} />
                {r.text}
              </span>
              <span class="tr-line-v muted">
                {r.sub} · {fmtDate(new Date(r.at).toISOString().slice(0, 10))}
              </span>
            </div>
          )}
        </For>
      </div>
    </Show>
  )
}
