/** @jsxImportSource @solidjs/web */
// A multi-select row for additive metadata (Solid; the React one is in ui.tsx). The sheet mirrors
// the selection itself so each tap shows its check at once while the caller saves the value.
import { createSignal, For, Show, untrack, type Element as SolidElement } from 'solid-js'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import { Row } from './list.solid.tsx'
import { OptionText } from './select.solid.tsx'
import type { ChoiceValue, Option } from './types.ts'

type Common<T extends ChoiceValue> = {
  options: Option<T>[]
  onToggle: (value: T) => void
  doneLabel?: SolidElement
}

export function MultiSelectRow<T extends ChoiceValue>(
  props: Common<T> & {
    icon?: string
    iconTint?: string
    title?: SolidElement
    values: T[]
    sheetTitle?: SolidElement
    noneLabel?: string
  },
) {
  const summary = () => {
    const picked = props.options.filter((o) => props.values.includes(o.value))
    return picked.length ? picked.map((o) => String(o.label as string | number)).join(', ') : props.noneLabel || ''
  }
  const open = () =>
    openSolidSheet((close) => (
      <MultiSelectSheet
        values={props.values}
        options={props.options}
        onToggle={props.onToggle}
        title={props.sheetTitle || props.title}
        doneLabel={props.doneLabel}
        close={close}
      />
    ))
  return (
    <Row
      icon={props.icon}
      iconTint={props.iconTint}
      title={props.title}
      value={summary()}
      accessory="chevron"
      onClick={open}
    />
  )
}

function MultiSelectSheet<T extends ChoiceValue>(
  props: Common<T> & { values: T[]; title?: SolidElement; close: () => void },
) {
  // From the values the sheet opened with; the taps then keep it.
  const [sel, setSel] = createSignal<T[]>(untrack(() => props.values))
  const toggle = (value: T) => {
    setSel((cur) => (cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value]))
    props.onToggle(value)
  }
  return (
    <>
      <h3>{props.title}</h3>
      <div class="sect-b">
        <For each={props.options}>
          {(o) => (
            <button class={['lrow tap', { on: sel().includes(o.value) }]} onClick={() => toggle(o.value)}>
              <OptionText option={o} />
              <Show when={sel().includes(o.value)}>
                <Icon name="check" class="lrow-k" />
              </Show>
            </button>
          )}
        </For>
      </div>
      <div style={{ height: '8px' }} />
      <Button variant="primary" onClick={() => props.close()}>
        {props.doneLabel || 'Done'}
      </Button>
    </>
  )
}
