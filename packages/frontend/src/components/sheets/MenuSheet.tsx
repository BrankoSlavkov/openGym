import * as stylex from '@stylexjs/stylex'
import { styles } from '../../sheets.styles.ts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import Icon from '../Icon.tsx'
import { tappable } from '../../lib/use-sheet-keyboard.ts'
import { ui } from './shared/store.ts'
import { menuGroups, type MenuEntryOf, type MenuItemOf, type MenuSectionOf } from './menu-model.ts'

/* ============================ menu sheet ============================ */
// A list of actions, one per row, closing on tap. This is where the workout screen parks
// everything that is not a set you are about to log: the point of a single "more" button is
// that the ten things you do once a session stop competing with the two you do every set.
// items: [{ icon, label, sub, onClick, danger, disabled, on }] — `on` draws a check for toggles.
// sections: [{ title, items }] instead of `items` splits a longer menu into groups, each with an
// optional small header; a group whose items are all falsy is left out, header and all.
// `accent` tints a row's icon, for the one entry a menu leads with.
// A title is shown as written: most are sentences ("Convert to lb?", "Set 2"), which a default
// title-casing turned into "Convert To Lb?". An exercise name passes exerciseNameClass as
// titleClass, which title-cases the lower-case packs and leaves a cased one alone.
// A section can also be `{ more: [sections], label }`: the rarely used part of a menu, folded
// into one "More" row (v1.4.4, "the ⋯ menu has a lot lot lot"). Its sub names what is inside,
// so nothing is hidden without a hint; a tap opens the groups right there, in place of the row,
// and moves focus to the first of them. A fold with a single item left in it is not worth a
// tap and shows that item as is; with none it is left out like any empty group.
/** One row of a menu sheet. */
export type MenuItem = MenuItemOf<ReactNode>
type MenuEntry = MenuEntryOf<ReactNode>
/** A group of menu rows, or a fold of rarely used groups behind one "More" row. */
export type MenuSection = MenuSectionOf<ReactNode>
export interface MenuOptions {
  title?: ReactNode
  titleClass?: string
  subtitle?: ReactNode
  items?: MenuEntry[]
  sections?: MenuSection[]
}
interface MenuSheetProps extends MenuOptions {
  close: () => void
}
function MenuSheet({ title, titleClass = '', subtitle, items, sections, close }: MenuSheetProps) {
  const [open, setOpen] = useState(false)
  const firstMore = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) firstMore.current?.focus()
  }, [open])
  const groups = menuGroups(sections, items, open, () => setOpen(true))
  return (
    <>
      {title && (
        <h3 className={titleClass || undefined} style={{ marginBottom: subtitle ? 2 : 10 }}>
          {title}
        </h3>
      )}
      {subtitle && (
        <div className="muted small" style={{ marginBottom: 10 }}>
          {subtitle}
        </div>
      )}
      {groups.map((g, gi) => (
        <div key={gi} className={'menu-group' + (sections ? ' grouped' : '')}>
          {g.title && <div className={'menu-sec ' + stylex.props(styles.menuSec).className}>{g.title}</div>}
          <div className="list menu-list">
            {g.items.map((it, i) => (
              <div
                key={i}
                ref={g.first && i === 0 ? firstMore : undefined}
                className={
                  'item menu-item' +
                  (it.danger ? ' danger' : '') +
                  (it.disabled ? ' disabled' : '') +
                  (it.accent ? ' accent' : '') +
                  (it.fold ? ' menu-more' : '')
                }
                aria-disabled={it.disabled || undefined}
                aria-expanded={it.fold ? false : undefined}
                {...tappable(
                  it.disabled
                    ? null
                    : it.fold
                      ? it.onClick
                      : () => {
                          close()
                          it.onClick && it.onClick()
                        },
                )}
              >
                {it.lead ? (
                  <span className="lrow-i" aria-hidden="true">
                    {it.lead}
                  </span>
                ) : (
                  it.icon && (
                    <span className="lrow-i">
                      <Icon name={it.icon} />
                    </span>
                  )
                )}
                <div className="grow">
                  <div className="tt">{it.label}</div>
                  {it.sub && <div className="ss">{it.sub}</div>}
                </div>
                {it.on != null && (
                  <span className={'menu-on' + (it.on ? ' is-on' : '')}>
                    <Icon name="check" />
                  </span>
                )}
                {it.chevron && <Icon name="chevronRight" className="menu-chev" />}
                {it.fold && <Icon name="chevronDown" className="menu-chev" />}
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  )
}
export function menuSheet(opts: MenuOptions) {
  ui().openSheet((close) => <MenuSheet {...opts} close={close} />)
}
