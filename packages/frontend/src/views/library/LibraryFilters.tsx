/** @jsxImportSource @solidjs/web */
// The Library's Filters sheet (P7), in Solid (migration-plan.md C2): the kind of exercise and the
// equipment, as wrapping chips. Every tap filters the list behind it at once; Done only closes.
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../../components/Button.solid.tsx'
import type { FilterChoice } from './create-library.solid.ts'

interface LibraryFiltersProps {
  close: () => void
  cat: string
  eq: string
  filtersFor: (cat: string, eq: string) => FilterChoice
  onChange: (cat: string, eq: string) => void
}

function ChipGroup(props: {
  title: string
  any: string
  opts: string[]
  on: string
  nocap?: boolean
  onPick: (v: string) => void
}) {
  return (
    <Show when={props.opts.length > 1}>
      <h4 class="sec">{props.title}</h4>
      <div class="chips wrap">
        <button
          type="button"
          class={['chip nocap', { on: !props.on }]}
          aria-pressed={!props.on ? 'true' : 'false'}
          onClick={() => props.onPick('')}
        >
          {props.any}
        </button>
        <For each={props.opts}>
          {(x) => (
            <button
              type="button"
              class={['chip', { on: props.on === x }]}
              aria-pressed={props.on === x ? 'true' : 'false'}
              onClick={() => props.onPick(x)}
            >
              {x}
            </button>
          )}
        </For>
      </div>
    </Show>
  )
}

function LibraryFilters(props: LibraryFiltersProps) {
  const [c, setC] = createSignal(untrack(() => props.cat))
  const [e, setE] = createSignal(untrack(() => props.eq))
  const choice = createMemo(() => props.filtersFor(c(), e()))
  const set = (nc: string, ne: string) => {
    setC(nc)
    setE(ne)
    props.onChange(nc, ne)
  }
  return (
    <div class="lib-fsheet">
      <h3>Filters</h3>
      <ChipGroup
        title="Exercise type"
        any="Any type"
        opts={choice().catOpts}
        on={choice().catOn}
        onPick={(x) => set(x, e())}
      />
      <ChipGroup
        title="Equipment"
        any="Any equipment"
        opts={choice().eqOpts}
        on={choice().eqOn}
        onPick={(x) => set(c(), x)}
      />
      <div style={{ height: '16px' }} />
      <Button variant="primary" onClick={() => props.close()}>
        Done
      </Button>
      <Show when={choice().catOn || choice().eqOn}>
        <Button variant="ghost" class="dim" style={{ 'margin-top': '6px' }} onClick={() => set('', '')}>
          Clear filters
        </Button>
      </Show>
    </div>
  )
}

/** Opens the Filters sheet on the current choice; `onChange` gets every tap. */
export function libraryFiltersSheet(opts: Omit<LibraryFiltersProps, 'close'>) {
  return openSolidSheet((close) => <LibraryFilters {...opts} close={close} />)
}
