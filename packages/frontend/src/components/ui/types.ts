// The shapes the Solid controls share (ui/*.tsx).
import type { Element as JSXElement } from 'solid-js'

export type ChoiceValue = string | number | boolean | null
export type Option<T extends ChoiceValue> = { value: T; label: JSXElement; icon?: string; subtitle?: JSXElement }
type SearchMeta = { placeholder?: string; label?: string; emptyLabel?: JSXElement }
export type Search<T extends ChoiceValue> =
  | (SearchMeta & { match?: (option: Option<T>, query: string) => boolean })
  | (SearchMeta & ((option: Option<T>, query: string) => boolean))
export type PickerProps<T extends ChoiceValue> = {
  title?: JSXElement
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
  search?: Search<T>
}
