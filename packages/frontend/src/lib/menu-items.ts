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

export function menuItemsOf<T>(menu: Menu<T>): Truthy<T>[] {
  const flat = (list?: MenuSection<T>[] | undefined): (T | null | undefined | false | 0 | '')[] =>
    (list || []).flatMap((g) => (g.more ? flat(g.more) : g.items || []))
  return (menu.sections ? flat(menu.sections) : menu.items || []).filter((item): item is Truthy<T> => Boolean(item))
}
