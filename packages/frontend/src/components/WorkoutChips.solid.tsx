/** @jsxImportSource @solidjs/web */
// The chip row at the top of a running workout, in Solid (migration-plan.md, E1; the React one,
// WorkoutChips.tsx, stays for the React workout until E3). One numbered chip per exercise, a
// superset as one chip, filled in as far as its work sets are ticked; the current one wears the
// accent ring. A tap jumps there; what "there" means is the view's call (onPick).
//
// The row has one fixed height whatever happens in it, and scrolls sideways on its own (the
// .chips strip rules in index.css), never the page.
import { createEffect, createMemo, For, Show } from 'solid-js'
import type { WorkoutEntry } from '../lib/domain-types.ts'
import { exerciseChips, type ExerciseChip } from '../lib/exercise-chips.ts'
import { revealChip } from '../lib/reveal-chip.ts'
import Icon from './Icon.solid.tsx'
import { chipClass, chipLabel, chipNames } from './workout-pieces/workout-chips-core.ts'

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
    () => curKey() + '|' + chips().length,
    () => {
      const chip = strip?.querySelector('[aria-current]')
      if (strip && chip) revealChip(strip, chip)
    },
  )
  return (
    <Show when={chips().length}>
      <nav ref={(el) => (strip = el)} class="chips wchips" aria-label="Exercises in this workout">
        <For each={chips()} keyed={(c) => c.key}>
          {(c) => {
            const names = createMemo(() => chipNames(c(), props.entries))
            return (
              <button
                type="button"
                class={chipClass(c())}
                data-unit-key={c().key}
                aria-current={c().current ? 'step' : undefined}
                aria-label={chipLabel(c(), names())}
                title={names()}
                style={{ '--f': String(c().fill) }}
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
