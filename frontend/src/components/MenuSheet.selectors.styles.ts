import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- menu sheet (the workout's "more" menus) --- */
  menuListMenuItem: {
    minHeight: '52px',
    padding: '8px 12px',
  },
  menuListMenuItemLrowI: {
    width: '32px',
    height: '32px',
    fontSize: 'var(--fs-callout)',
    background: 'var(--surface-2)',
    color: 'var(--label)',
  },
  menuListTtLrowI: { color: 'var(--red)' },
  menuListMenuItemDisabled: {
    opacity: '.4',
    pointerEvents: 'none',
  },
  menuOn: {
    color: 'transparent',
    fontSize: 'var(--fs-callout)',
    flex: 'none',
  },
  menuOnIsOn: { color: 'var(--acc-ink)' },
  /* A grouped menu (menuSheet's `sections`): groups sit apart, each with a small header, so a long
     list reads as four short ones. */
  menuGroupGrouped: { marginTop: '14px' },
  menuGroupGroupedMenuList: {
    gap: '0',
    background: 'var(--surface)',
    borderRadius: 'var(--r-card)',
    overflow: 'hidden',
  },
  menuGroupGroupedMenuItem: {
    borderRadius: '0',
    position: 'relative',
  },
  menuGroupGroupedMenuItemBefore: {
    content: "''",
    position: 'absolute',
    top: '0',
    insetInlineStart: '56px',
    insetInlineEnd: '0',
    height: 'var(--hair)',
    background: 'var(--sep-op)',
  },
  menuListAccentLrowI: {
    background: 'var(--acc)',
    color: 'var(--on-acc)',
  },
  menuChev: {
    color: 'var(--label-3)',
    fontSize: '.875rem',
    flex: 'none',
  },
  menuChevRtl: { transform: 'scaleX(-1)' },
})

export const selectors = [
  [751, ['.menu-list .menu-item', selectorStyles.menuListMenuItem]],
  [752, ['.menu-list .menu-item .lrow-i', selectorStyles.menuListMenuItemLrowI]],
  [753, ['.menu-list .menu-item.danger .tt,.menu-list .menu-item.danger .lrow-i', selectorStyles.menuListTtLrowI]],
  [754, ['.menu-list .menu-item.disabled', selectorStyles.menuListMenuItemDisabled]],
  [755, ['.menu-on', selectorStyles.menuOn]],
  [756, ['.menu-on.is-on', selectorStyles.menuOnIsOn]],
  [757, ['.menu-group.grouped+.menu-group.grouped', selectorStyles.menuGroupGrouped]],
  [758, ['.menu-group.grouped .menu-list', selectorStyles.menuGroupGroupedMenuList]],
  [759, ['.menu-group.grouped .menu-item', selectorStyles.menuGroupGroupedMenuItem]],
  [760, ['.menu-group.grouped .menu-item+.menu-item::before', selectorStyles.menuGroupGroupedMenuItemBefore, true]],
  [761, ['.menu-list .menu-item.accent .lrow-i', selectorStyles.menuListAccentLrowI]],
  [762, ['.menu-chev', selectorStyles.menuChev]],
  [763, ['[dir="rtl"] .menu-chev', selectorStyles.menuChevRtl]],
]
