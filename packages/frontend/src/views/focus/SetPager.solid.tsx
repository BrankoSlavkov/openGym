/** @jsxImportSource @solidjs/web */
// Under the Solid Focus card: the sets of the exercise as dots, and the chevrons beside them.
import { For } from 'solid-js'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../FocusView.styles.ts'
import type { Focus } from './create-focus.solid.ts'

export default function SetPager(props: { f: Focus }) {
  const f = props.f
  return (
    <footer {...sx(null, x.pager)}>
      <button
        {...sx(null, x.pagerBtn)}
        aria-label="Previous set"
        disabled={f.setIdx() === 0}
        onClick={() => f.act().selectSet(f.setIdx() - 1)}
      >
        <Icon name="chevronLeft" />
      </button>
      <div {...sx('focus-dots', x.dots)}>
        <For each={f.entry().sets} keyed={false}>
          {(row, index) => (
            <button
              aria-label={`Set ${index + 1}`}
              {...sx(
                [index === f.setIdx() && 'active', row().done && 'done'],
                x.dot,
                index === f.setIdx() && x.dotActive,
                row().done && x.dotDone,
              )}
              onClick={() => f.act().selectSet(index)}
            />
          )}
        </For>
      </div>
      <button
        {...sx(null, x.pagerBtn)}
        aria-label="Next set"
        disabled={f.setIdx() === f.entry().sets.length - 1}
        onClick={() => f.act().selectSet(f.setIdx() + 1)}
      >
        <Icon name="chevronRight" />
      </button>
    </footer>
  )
}
