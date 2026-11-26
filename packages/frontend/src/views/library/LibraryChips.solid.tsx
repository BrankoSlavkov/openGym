/** @jsxImportSource @solidjs/web */
// The Library's one row of filters (redesign 1.4.5, P7), in Solid (migration-plan.md C2): Filters
// opens the sheet with the kind of exercise and the equipment, any choice made there sits beside it
// as a chip you can clear, then the body parts. Nothing is filled while nothing is chosen, and a
// chosen chip is a neutral fill, not the accent. Tapping the chosen body part again shows them all.
// Changing body part keeps the equipment filter (issue #71): the eqOn fallback drops it only for the
// current view if the new body part has nothing under it, without forgetting the choice.
import { createEffect, For, Show } from 'solid-js'
import { BODYPARTS } from '../../lib/exercises.ts'
import { revealChip } from '../../lib/reveal-chip.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Library.styles.ts'
import Icon from '../../components/Icon.solid.tsx'
import { libraryFiltersSheet } from './LibraryFilters.solid.tsx'
import type { Library } from './create-library.solid.ts'

function ClearChip(props: { value: string; onClear: () => void }) {
  return (
    <button
      type="button"
      class="chip on ichip"
      aria-label={'Clear' + ': ' + props.value}
      onClick={() => props.onClear()}
    >
      {props.value}
      <Icon name="xmark" />
    </button>
  )
}

export default function LibraryChips(props: { lib: Library }) {
  const lib = props.lib
  let strip: HTMLDivElement | undefined
  // A body part chosen from code or off to the side is pulled into view along the strip.
  createEffect(lib.bp, () => {
    const chip = strip?.querySelector('.chip.on')
    if (chip) revealChip(strip, chip)
  })
  const sheetOn = () => (lib.catOn() ? 1 : 0) + (lib.eqOn() ? 1 : 0)
  const openFilters = () =>
    libraryFiltersSheet({
      cat: lib.catOn(),
      eq: lib.eqOn(),
      filtersFor: lib.filtersFor,
      onChange: (c, e) => lib.setFilters(c, e),
    })
  return (
    <div class="chips lib-filters" data-tour="lib-filters" ref={(n) => (strip = n)}>
      <button
        type="button"
        class={['chip nocap ichip lib-fbtn', { on: sheetOn() > 0 }]}
        aria-haspopup="dialog"
        onClick={openFilters}
      >
        <Icon name="slider" />
        Filters
        <Show when={sheetOn()}>
          <span {...sx('lib-fn', styles.libFn)}>{sheetOn()}</span>
        </Show>
      </button>
      <Show when={lib.catOn()}>{(c) => <ClearChip value={c()} onClear={() => lib.clearCat()} />}</Show>
      <Show when={lib.eqOn()}>{(e) => <ClearChip value={e()} onClear={() => lib.clearEq()} />}</Show>
      <For each={BODYPARTS}>
        {(b) => (
          <button
            class={['chip', { on: lib.bp() === b, ichip: lib.bp() === b }]}
            aria-pressed={lib.bp() === b ? 'true' : 'false'}
            onClick={() => lib.toggleBp(b)}
          >
            {b}
            <Show when={lib.bp() === b}>
              <Icon name="xmark" />
            </Show>
          </button>
        )}
      </For>
    </div>
  )
}
