import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* your own photo or video on a built-in exercise (lib/ex-media.js): the switch to the animation
     sits top-end on the picture, clear of the play hint and the minimize toggle at the bottom */
  ownWrapOwnFlip: {
    position: 'absolute',
    top: '9px',
    insetInlineEnd: '9px',
    zIndex: '2',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '32px',
    background: 'rgba(0,0,0,.62)',
    color: '#fff',
    border: 'none',
    borderRadius: '99px',
    padding: '5px 11px',
    fontSize: 'var(--fs-caption)',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'transform var(--fast),background var(--fast)',
  },
  ownWrapOwnFlipActive: {
    transform: 'scale(.96)',
    background: 'rgba(0,0,0,.6)',
  },
  ownWrapOwnFlipIcn: { fontSize: 'var(--fs-footnote)' },
  ownMedia: { marginTop: '4px' },
  /* superset: both exercises are on screen together, so the animations have to give way —
     at 180px you had to scroll a full screen between two exercises done back-to-back */
  exmediaCompactImg: { height: '120px' },
  exmediaMiniImg: { height: '84px' },
  /* both the animation and the still failed to load: a neutral tile instead of the browser's
     broken-image glyph; same heights as the picture so the card does not jump. tap retries. */
  exmediaBroken: { background: 'var(--surface-2)' },
  exmediaX: {
    width: '100%',
    height: '320px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--label-3)',
    fontSize: '2.125rem',
  },
  exmediaCompactExmediaX: { height: '120px' },
  exmediaMiniExmediaX: { height: '84px' },
})

export const selectors = [
  [465, ['.own-wrap .own-flip', selectorStyles.ownWrapOwnFlip, true]],
  [466, ['.own-wrap .own-flip:active', selectorStyles.ownWrapOwnFlipActive]],
  [467, ['.own-wrap .own-flip .icn', selectorStyles.ownWrapOwnFlipIcn]],
  [468, ['.own-media', selectorStyles.ownMedia]],
  [469, ['.exmedia.compact img', selectorStyles.exmediaCompactImg]],
  [470, ['.exmedia.mini img', selectorStyles.exmediaMiniImg]],
  [471, ['.exmedia.broken', selectorStyles.exmediaBroken]],
  [472, ['.exmedia-x', selectorStyles.exmediaX]],
  [473, ['.exmedia.compact .exmedia-x', selectorStyles.exmediaCompactExmediaX]],
  [474, ['.exmedia.mini .exmedia-x', selectorStyles.exmediaMiniExmediaX]],
]
