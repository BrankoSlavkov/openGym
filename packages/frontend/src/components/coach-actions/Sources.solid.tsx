/** @jsxImportSource @solidjs/web */
// The pages a web-researched answer of the Coach used, as links under it, in Solid
// (migration-plan.md, D6; was in CoachActions.tsx).
import { createMemo, For, Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { sourceLinks } from './coach-actions-core.ts'
import { styles } from './CoachActions.styles.ts'

export default function Sources(props: { list: readonly unknown[] | null | undefined }) {
  const links = createMemo(() => sourceLinks(props.list))
  return (
    <Show when={links().length}>
      <div {...sx('coach-src', styles.src)}>
        <span>Sources</span>
        <For each={links()} keyed={false}>
          {(s) => (
            <a {...sx(null, styles.srcLink)} href={s().url} target="_blank" rel="noopener noreferrer">
              {s().text}
            </a>
          )}
        </For>
      </div>
    </Show>
  )
}
