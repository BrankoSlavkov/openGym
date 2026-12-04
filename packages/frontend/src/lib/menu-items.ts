// Every row a menuSheet would show, in order, the ones folded under "More" included
// (sheets.tsx MenuSheet: `items`, or `sections` of { title, items } and { more: [sections] }).
// Falsy rows are dropped, as the sheet drops them. For code and tests that look a row up by label.
interface MenuSection<T> {
  title?: unknown
  more?: MenuSection<T>[]
  items?: (T | null | undefined | false | 0 | '')[]
}
export interface Menu<T> {
  sections?: MenuSection<T>[]
  items?: (T | null | undefined | false | 0 | '')[]
}

type Truthy<T> = Exclude<T, null | undefined | false | 0 | ''>
type ListItem<L> = NonNullable<L> extends readonly (infer I)[] ? I : never
type SectionItem<G> = G extends { items?: infer L } ? ListItem<L> : never
/** The row type of a menu, read off its `items`, or its sections' when it has no `items`. */
type ItemOf<M> = 'items' extends keyof M
  ? ListItem<M['items' & keyof M]>
  : 'sections' extends keyof M
    ? SectionItem<ListItem<M['sections' & keyof M]>>
    : never

export function menuItemsOf<M extends Menu<unknown>>(menu: M): Truthy<ItemOf<M>>[]
export function menuItemsOf<T>(menu: Menu<T>): Truthy<T>[]
export function menuItemsOf(menu: Menu<unknown>): unknown[] {
  const flat = (list?: MenuSection<unknown>[] | undefined): unknown[] =>
    (list || []).flatMap((g) => (g.more ? flat(g.more) : g.items || []))
  return (menu.sections ? flat(menu.sections) : menu.items || []).filter(Boolean)
}
