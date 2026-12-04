// Each exercise or superset gets a numbered chip that fills as sets are ticked. The current
// chip has an accent ring. Tapping a chip calls onPick to jump to it.
//
// The row has one fixed height whatever happens in it, and scrolls sideways on its own (the
// .chips strip rules in index.css), never the page.
import { createEffect, createMemo, For, Show } from 'solid-js'
import type { WorkoutEntry } from '../lib/domain-types.ts'
import { exerciseChips, type ExerciseChip } from '../lib/exercise-chips.ts'
import { revealChip } from '../lib/reveal-chip.ts'
import Icon from './Icon.tsx'
import { chipClass, chipLabel, chipNames, sameChip } from './workout-pieces/workout-chips-core.ts'

export default function WorkoutChips(props: {
  entries: WorkoutEntry[]
  cur: number
  onPick: (chip: ExerciseChip) => void
}) {
  let strip: HTMLElement | undefined
  const chips = createMemo(() => exerciseChips(props.entries, props.cur))
  const curKey = createMemo(() => chips().find((c) => c.current)?.key ?? '')
  // Keep the current chip in view along the strip: after a tap, a swipe to the next card, or the
  // marker moving on. Only the strip scrolls.
  createEffect(
    createMemo(() => curKey() + '|' + chips().length),
    () => {
      const chip = strip?.querySelector('[aria-current]')
      if (strip && chip) revealChip(strip, chip)
    },
  )
  return (
    <Show when={chips().length}>
      <nav ref={(el) => (strip = el)} class="chips wchips" aria-label="Exercises in this workout">
        <For each={chips()} keyed={(c) => c.key}>
          {(item) => {
            const c = createMemo(item, { equals: sameChip })
            const names = createMemo(() => chipNames(c(), props.entries))
            const fill = createMemo(() => c().fill)
            return (
              <button
                type="button"
                class={chipClass(c())}
                data-unit-key={c().key}
                aria-current={c().current ? 'step' : undefined}
                aria-label={chipLabel(c(), names())}
                title={names()}
                style={{ '--f': String(fill()) }}
                onClick={() => props.onPick(c())}
              >
                <span>{c().n}</span>
                <Show when={c().unit.length > 1}>
                  <Icon name="link" />
                </Show>
              </button>
            )
          }}
        </For>
      </nav>
    </Show>
  )
}
