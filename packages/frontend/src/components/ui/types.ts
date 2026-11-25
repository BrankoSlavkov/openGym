// The shapes the Solid controls share (ui/*.solid.tsx).
import type { Element as SolidElement } from 'solid-js'

export type ChoiceValue = string | number | boolean | null
export type Option<T extends ChoiceValue> = { value: T; label: SolidElement; icon?: string; subtitle?: SolidElement }
type SearchMeta = { placeholder?: string; label?: string; emptyLabel?: SolidElement }
export type Search<T extends ChoiceValue> =
  | (SearchMeta & { match?: (option: Option<T>, query: string) => boolean })
  | (SearchMeta & ((option: Option<T>, query: string) => boolean))
export type PickerProps<T extends ChoiceValue> = {
  title?: SolidElement
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
  search?: Search<T>
}
