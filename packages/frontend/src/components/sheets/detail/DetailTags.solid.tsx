/** @jsxImportSource @solidjs/web */
// The detail sheet's tags (detail-tags.ts): equipment, body part, the involved muscles, and "Other"
// opening the muscles folded into it, with a × to fold them again. migration-plan.md, B4.
import { createSignal, For, Show } from 'solid-js'
import Icon from '../../Icon.solid.tsx'
import type { Ex } from '../shared/store.ts'
import { detailTags, type DetailTag } from './detail-tags.ts'

export default function DetailTags(props: { ex: Ex }) {
  const [showOther, setShowOther] = createSignal(false)
  const tag = (tg: DetailTag) => (
    <Show
      when={tg.other}
      fallback={
        <span class={'tag' + (tg.acc ? ' acc' : '')}>
          <Show when={tg.icon}>{(name) => <Icon name={name()} />}</Show>
          {tg.label}
        </span>
      }
    >
      {(other) => (
        <Show
          when={showOther()}
          fallback={
            <button type="button" class="tag" onClick={() => setShowOther(true)}>
              {tg.label}
            </button>
          }
        >
          <For each={other()}>
            {(m) => (
              <span class="tag dim">
                {m.label} {m.pct}
              </span>
            )}
          </For>
          <button type="button" class="tag" onClick={() => setShowOther(false)} aria-label="Close">
            ×
          </button>
        </Show>
      )}
    </Show>
  )
  return (
    <div class="row" style={{ gap: '6px', 'flex-wrap': 'wrap', margin: '10px 0' }}>
      <For each={detailTags(props.ex)}>{tag}</For>
    </div>
  )
}
