/** @jsxImportSource @solidjs/web */
// A saved workout's circuits (history detail, the finish summary), in Solid (migration-plan.md, A4;
// the React CircuitResults in CircuitCard.tsx stays for the React sheets): what each one scored, its
// round times, and how that compares with the same circuit the time before.
import { createMemo, For, Show } from 'solid-js'
import { sx } from '../solid/sx.ts'
import { styles } from './CircuitCard.styles.ts'
import { useStore } from '../store/useStore.ts'
import type { Workout } from '../lib/domain-types.ts'
import { circuitResultsView } from './circuit-card-model.ts'
import Icon from './Icon.solid.tsx'

export default function CircuitResults(props: { w: Workout }) {
  const workouts = useStore.select((s) => s.S.workouts)
  const list = createMemo(() => circuitResultsView(props.w, workouts()))
  return (
    <Show when={list().length}>
      <div {...sx('cr', styles.cr)} data-circuit-results>
        <For each={list()}>
          {(c) => (
            <div {...sx('cr-i', styles.crI)}>
              <div {...sx('cr-h', styles.crH)}>
                <Icon name="stopwatch" />
                <span>{c.title}</span>
              </div>
              <div {...sx('cr-v', styles.crV)}>{c.score}</div>
              <Show when={c.rounds}>
                <div class="cr-s">{c.rounds}</div>
              </Show>
              <Show when={c.cmp}>
                <div class="cr-s accent">{c.cmp}</div>
              </Show>
            </div>
          )}
        </For>
      </div>
    </Show>
  )
}
