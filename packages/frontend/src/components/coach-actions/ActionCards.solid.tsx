/** @jsxImportSource @solidjs/web */
// What the Coach offered to do, under its answer, in Solid (migration-plan.md, D6; was in
// CoachActions.tsx): each one a card that opens a preview (run-action.ts).
import { createMemo, For, Show } from 'solid-js'
import type { AppState } from '../../lib/domain-types.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../Icon.solid.tsx'
import { actionCards } from './coach-actions-core.ts'
import { styles } from './CoachActions.styles.ts'
import { runAction } from './run-action.ts'

export default function ActionCards(props: { actions: readonly unknown[] | null | undefined; S: AppState }) {
  const list = createMemo(() => actionCards(props.actions, props.S))
  return (
    <Show when={list().length}>
      <div {...sx(null, styles.acts)}>
        <For each={list()} keyed={false}>
          {(c) => (
            <button type="button" {...sx('coach-act', styles.act)} onClick={() => void runAction(c().a)}>
              <span {...sx(null, styles.actIcon)}>
                <Icon name={c().l.icon} />
              </span>
              <span {...sx(null, styles.actText)}>
                <b {...sx(null, styles.actTitle)}>{c().l.title}</b>
                <Show when={c().l.sub}>{(sub) => <span {...sx(null, styles.actSub)}>{sub()}</span>}</Show>
              </span>
              <Icon name="chevronRight" class="chev" />
            </button>
          )}
        </For>
      </div>
    </Show>
  )
}
