/** @jsxImportSource @solidjs/web */
// Pickers (Solid; the React ones are in ui.tsx). They replace <select>, whose system list ignores
// the app's theme (a white sheet in dark mode) and shows only a bare label: our own sheet with a
// check on the current value, which is also how iOS handles a long option list.
import { createEffect, createMemo, createSignal, For, Show, type Element as SolidElement } from 'solid-js'
import { createSheetKeyboard } from '../../primitives/create-sheet-keyboard.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import { SearchField } from './fields.solid.tsx'
import { Row } from './list.solid.tsx'
import type { ChoiceValue, Option, PickerProps } from './types.ts'

export function SelectRow<T extends ChoiceValue>(
  props: PickerProps<T> & { icon?: string; iconTint?: string; sheetTitle?: SolidElement; stackedValue?: boolean },
) {
  const cur = () => props.options.find((o) => o.value === props.value)
  return (
    <Row
      icon={props.icon}
      iconTint={props.iconTint}
      title={props.title}
      value={cur()?.label ?? String(props.value)}
      accessory="chevron"
      onClick={() =>
        openSelectSheet({
          title: props.sheetTitle || props.title,
          value: props.value,
          options: props.options,
          onChange: props.onChange,
          search: props.search,
        })
      }
      class={props.stackedValue ? 'lrow-stack-value' : ''}
    />
  )
}

/** The picker sheet of SelectRow on its own, for a control that is not a row (Stats' menu buttons). */
export function openSelectSheet<T extends ChoiceValue>(props: PickerProps<T>) {
  return openSolidSheet((close) => <SelectSheet {...props} close={close} />)
}

/**
 * A compact button that names the current choice and opens the picker sheet: for a choice that
 * would overflow a segmented control. The accessible name says what is chosen for what ("Period: Week").
 */
export function MenuButton<T extends ChoiceValue>(props: PickerProps<T> & { class?: string }) {
  const cur = () => props.options.find((o) => o.value === props.value) || props.options[0]
  return (
    <Button
      size="sm"
      trailingIcon="chevronDown"
      class={'menu-btn' + (props.class ? ' ' + props.class : '')}
      aria-haspopup="dialog"
      aria-label={((props.title ?? '') as string) + ': ' + ((cur()?.label ?? '') as string)}
      onClick={() =>
        openSelectSheet({ title: props.title, value: props.value, options: props.options, onChange: props.onChange })
      }
    >
      {cur()?.label}
    </Button>
  )
}

function SelectSheet<T extends ChoiceValue>(props: PickerProps<T> & { close: () => void }) {
  const [query, setQuery] = createSignal('')
  let input: HTMLInputElement | undefined
  let first: HTMLButtonElement | undefined
  const sync = createSheetKeyboard(
    () => input,
    () => !!props.search,
  )
  const visible = createMemo(() => {
    const s = props.search
    const match = typeof s === 'function' ? s : s?.match
    const q = query()
    return match ? props.options.filter((o) => match(o, q)) : props.options
  })

  // Filtering can leave the first result underneath the mobile keyboard: scroll the sheet itself
  // rather than letting focus or scrollIntoView move the page. A primitive key: once per change.
  createEffect(
    () => (query().trim() && visible().length ? query() + '\n' + visible().length : ''),
    (key) => {
      if (!key || !input || document.activeElement !== input) return
      const field = input
      const frame = requestAnimationFrame(() => {
        if (document.activeElement !== field) return
        const sheet = first?.closest<HTMLElement>('.sheet')
        if (!first || !sheet) return
        const viewport = window.visualViewport
        const visualBottom = viewport ? (viewport.offsetTop || 0) + viewport.height : window.innerHeight
        const sheetBottom = sheet.getBoundingClientRect().bottom || visualBottom
        const hiddenBy = first.getBoundingClientRect().bottom - Math.min(visualBottom, sheetBottom) + 8
        if (hiddenBy <= 0) return
        const maxScroll = Math.max(0, sheet.scrollHeight - sheet.clientHeight)
        const next = Math.min(maxScroll, Math.max(0, sheet.scrollTop + hiddenBy))
        if (next !== sheet.scrollTop) sheet.scrollTop = next
      })
      return () => cancelAnimationFrame(frame)
    },
  )

  return (
    <>
      <h3>{props.title}</h3>
      <Show when={props.search}>
        {(s) => (
          <div class="picker-search">
            <SearchField
              ref={(n) => (input = n)}
              value={query()}
              onInput={(e) => setQuery(e.currentTarget.value)}
              onClear={() => setQuery('')}
              onFocus={sync}
              placeholder={s().placeholder}
              aria-label={s().label || s().placeholder}
            />
          </div>
        )}
      </Show>
      <div class="sect-b">
        <For each={visible()}>
          {(o, i) => (
            <button
              ref={(n) => {
                if (i() === 0) first = n
              }}
              class="lrow tap"
              onClick={() => {
                props.close()
                props.onChange(o.value)
              }}
            >
              <OptionText option={o} />
              <Show when={o.value === props.value}>
                <Icon name="check" class="lrow-k" />
              </Show>
            </button>
          )}
        </For>
        <Show when={!visible().length && props.search}>
          {(s) => (
            <div class="empty">
              <div class="ico">
                <Icon name="magnifier" />
              </div>
              {s().emptyLabel}
            </div>
          )}
        </Show>
      </div>
      <div style={{ height: '8px' }} />
    </>
  )
}

/** An option's label and subtitle, as a list row shows them. */
export function OptionText<T extends ChoiceValue>(props: { option: Option<T> }) {
  return (
    <span class="lrow-m">
      <span class="lrow-t">{props.option.label}</span>
      <Show when={props.option.subtitle}>{(sub) => <span class="lrow-s">{sub()}</span>}</Show>
    </span>
  )
}
