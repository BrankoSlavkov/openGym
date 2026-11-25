// What a menu sheet shows, without a framework: the groups of rows, with the rarely used "More"
// fold either closed (one row naming what is inside) or opened in place. Shared by the React menu
// (MenuSheet.tsx) and the Solid one (MenuSheet.solid.tsx); `N` is that framework's element type.

/** One row of a menu sheet. */
export interface MenuItemOf<N> {
  icon?: string
  /** Drawn in place of the icon (an emoji, a glyph). */
  lead?: N
  label: N
  sub?: N
  onClick?: () => void
  danger?: boolean
  disabled?: boolean
  accent?: boolean
  chevron?: boolean
  /** Draws a check for a toggle. */
  on?: boolean | null
  fold?: boolean
  expanded?: boolean
}
export type MenuEntryOf<N> = MenuItemOf<N> | null | undefined | false | 0 | ''
/** A group of menu rows, or a fold of rarely used groups behind one "More" row. */
export interface MenuSectionOf<N> {
  title?: N
  items?: MenuEntryOf<N>[]
  more?: MenuSectionOf<N>[]
  label?: string
}
export interface MenuGroupOf<N> {
  title?: N
  items: MenuItemOf<N>[]
  /** The first group of an opened fold: it takes the focus. */
  first?: boolean
}
type Fold<N> = MenuSectionOf<N> & { more: MenuSectionOf<N>[] }
const isFold = <N>(g: MenuSectionOf<N>): g is Fold<N> => !!g.more
const groupsOf = <N>(list: MenuSectionOf<N>[] | null | undefined): (MenuGroupOf<N> | Fold<N>)[] =>
  (list || [])
    .map((g): MenuGroupOf<N> | Fold<N> =>
      isFold(g) ? g : { title: g.title, items: (g.items || []).filter((x): x is MenuItemOf<N> => !!x) },
    )
    .filter((g) => isFold(g) || g.items.length)

/**
 * The groups to draw. A group whose items are all falsy is left out, header and all. A fold with
 * one item left shows that item as is; with none it is left out; otherwise it is one "More" row
 * (its sub names what is inside) until `open`, then its groups in its place.
 */
export function menuGroups<N>(
  sections: MenuSectionOf<N>[] | undefined,
  items: MenuEntryOf<N>[] | undefined,
  open: boolean,
  onOpen: () => void,
): MenuGroupOf<N>[] {
  const groups: MenuGroupOf<N>[] = []
  for (const g of groupsOf(sections || [{ items }])) {
    if (!isFold(g)) {
      groups.push(g)
      continue
    }
    const inner = groupsOf(g.more).filter((x): x is MenuGroupOf<N> => !isFold(x))
    const all = inner.flatMap((x) => x.items)
    if (!all.length) continue
    if (all.length === 1) groups.push({ items: all })
    else if (open) inner.forEach((x, i) => groups.push({ ...x, first: i === 0 }))
    else
      groups.push({
        items: [
          {
            icon: 'more',
            label: (g.label || 'More') as N,
            sub: all.map((x) => x.label).join(', ') as N,
            fold: true,
            expanded: false,
            onClick: onOpen,
          },
        ],
      })
  }
  return groups
}
