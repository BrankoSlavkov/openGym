import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* the link to a video or a guide (#246): a quiet action tile under the picture, or in its place.
     A <button>, so the reset of the browser's button look comes first. */
  exlinkCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    textAlign: 'start',
    font: 'inherit',
    border: '0',
    background: 'var(--surface)',
    borderRadius: 'var(--r-card)',
    padding: '10px 14px',
    marginBottom: '12px',
    cursor: 'pointer',
    color: 'var(--label)',
    transition: 'background var(--fast),transform var(--fast)',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  exlinkCardActive: { background: 'var(--press-fill)' },
  exlinkIcon: {
    width: '34px',
    height: '34px',
    borderRadius: '9px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--surface-2)',
    color: 'var(--label)',
    fontSize: '1.125rem',
    flex: 'none',
  },
  exlinkMeta: {
    flex: '1',
    minWidth: '0',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  exlinkTitle: {
    fontSize: 'var(--fs-subhead)',
    fontWeight: '500',
    color: 'var(--label)',
    lineHeight: '1.25',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  /* a host name reads left to right in every language; text-align keeps it on the reading side */
  exlinkSub: {
    fontSize: 'var(--fs-caption)',
    color: 'var(--label-2)',
    lineHeight: '1.2',
    textAlign: 'start',
    unicodeBidi: 'plaintext',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  exlinkArr: {
    color: 'var(--label-3)',
    fontSize: '.875rem',
    flex: 'none',
  },
  exlinkCardMini: {
    padding: '6px 12px',
    gap: '10px',
  },
  exlinkCardMiniExlinkIcon: {
    width: '28px',
    height: '28px',
    fontSize: 'var(--fs-subhead)',
    borderRadius: '7px',
  },
  exlinkCardMiniExlinkTitle: { fontSize: 'var(--fs-footnote)' },
})

export const selectors = [
  [480, ['.exlink-card', selectorStyles.exlinkCard, true]],
  [481, ['.exlink-card:active', selectorStyles.exlinkCardActive]],
  [482, ['.exlink-icon', selectorStyles.exlinkIcon, true]],
  [483, ['.exlink-meta', selectorStyles.exlinkMeta]],
  [484, ['.exlink-title', selectorStyles.exlinkTitle, true]],
  [485, ['.exlink-sub', selectorStyles.exlinkSub, true]],
  [486, ['.exlink-arr', selectorStyles.exlinkArr]],
  [487, ['.exlink-card.mini', selectorStyles.exlinkCardMini]],
  [488, ['.exlink-card.mini .exlink-icon', selectorStyles.exlinkCardMiniExlinkIcon]],
  [489, ['.exlink-card.mini .exlink-title', selectorStyles.exlinkCardMiniExlinkTitle]],
]
