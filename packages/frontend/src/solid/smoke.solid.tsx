/** @jsxImportSource @solidjs/web */
// S1 check (migration-plan.md): a Solid 2 component compiled by @solidjs/vite-plugin beside React,
// styled with StyleX. Deleted once the first real Solid component (S4) covers the same ground.
import * as stylex from '@stylexjs/stylex'
import { createMemo, createSignal, For } from 'solid-js'
import { sx } from './sx.ts'

const styles = stylex.create({
  root: { display: 'flex', gap: 4 },
  on: { fontWeight: 700 },
})

export function SmokeCounter(props: { label: string; items: readonly string[] }) {
  const [count, setCount] = createSignal(0)
  const doubled = createMemo(() => count() * 2)
  return (
    <div {...sx('smoke', styles.root)} data-testid="smoke">
      <button type="button" onClick={() => setCount((n) => n + 1)}>
        {props.label} {count()}
      </button>
      <span data-testid="doubled" {...sx(null, doubled() > 2 && styles.on)}>
        {doubled()}
      </span>
      <ul>
        <For each={props.items}>{(item) => <li>{item}</li>}</For>
      </ul>
    </div>
  )
}
