/** @jsxImportSource @solidjs/web */
// A segmented choice (Solid; the React one is in ui.tsx): the selected pill slides between cells.
// `tour`: the app tour's anchor (data-tour). `ariaLabelledby` names the choice by its visible label.
// `of` names the card it belongs to, so each button says whose it is ("Body weight: 1M", P4).
import { createMemo, For, Show } from 'solid-js'
import { nameIn } from '../../lib/a11y-name.ts'
import Icon from '../Icon.solid.tsx'
import type { ChoiceValue, PickerProps } from './types.ts'

type SegmentedProps<T extends ChoiceValue> = Omit<PickerProps<T>, 'title' | 'search'> & {
  class?: string
  tour?: string
  ariaLabelledby?: string
  of?: string
}

export default function Segmented<T extends ChoiceValue>(props: SegmentedProps<T>) {
  const index = createMemo(() =>
    Math.max(
      0,
      props.options.findIndex((o) => o.value === props.value),
    ),
  )
  return (
    <div
      class={'seg ' + (props.class ?? '')}
      style={{ '--n': String(props.options.length), '--i': String(index()) }}
      data-tour={props.tour}
      role={props.ariaLabelledby ? 'group' : undefined}
      aria-labelledby={props.ariaLabelledby}
    >
      <span class="seg-sel" aria-hidden="true" />
      <For each={props.options}>
        {(o) => (
          <button
            class={o.value === props.value ? 'on' : ''}
            aria-pressed={o.value === props.value ? 'true' : 'false'}
            aria-label={props.of && typeof o.label === 'string' && o.label ? nameIn(props.of, o.label) : undefined}
            onClick={() => props.onChange(o.value)}
          >
            <Show when={o.icon}>{(name) => <Icon name={name()} />}</Show>
            <Show when={o.label}>
              <span>{o.label}</span>
            </Show>
          </button>
        )}
      </For>
    </div>
  )
}
