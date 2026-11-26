import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- back to top (components/ScrollTopButton.solid.tsx) --- */
  /* Above the tab bar, at the end of the 560px column on a computer, and up over the rest bar while
     it is there. Only transform and opacity move: it pops in with a small overshoot and eases out
     without one. Visibility goes last on the way out, so a hidden button takes no taps or focus. */
  totop: {
    position: 'fixed',
    insetInlineEnd: 'max(16px,calc(50vw - 264px))',
    bottom: 'calc(80px + var(--sab))',
    zIndex: '45',
    width: '44px',
    height: '44px',
    borderRadius: '50%',
    display: 'grid',
    placeItems: 'center',
    background: 'var(--surface-raised)',
    color: 'var(--acc-ink)',
    border: 'var(--hair) solid var(--raised-line)',
    boxShadow: '0 8px 22px -8px rgba(0,0,0,.5)',
    opacity: '0',
    transform: 'translateY(10px) scale(.6)',
    visibility: 'hidden',
    pointerEvents: 'none',
    transition: 'opacity var(--fast),transform var(--med) var(--ease),visibility 0s linear var(--med)',
  },
  totopOn: {
    opacity: '1',
    transform: 'none',
    visibility: 'visible',
    pointerEvents: 'auto',
    transition: 'opacity var(--fast),transform 380ms cubic-bezier(.3,1.5,.5,1),visibility 0s',
  },
  totopLight: { background: 'var(--surface)' },
  totopActive: { transform: 'scale(var(--press-scale-sm))' },
  totopFocusVisible: {
    outline: '2px solid var(--acc-ink)',
    outlineOffset: '2px',
  },
  totopIcn: {
    fontSize: '1.3125rem',
    '--icon-stroke': '2.1',
  },
  restingTotopBody: { bottom: 'calc(172px + var(--sab))' },
})

export const selectors = [
  [1237, ['#totop', selectorStyles.totop, true]],
  [1238, ['#totop.on', selectorStyles.totopOn, true]],
  [1239, [':root[data-theme="light"] #totop', selectorStyles.totopLight]],
  [1240, ['#totop:active', selectorStyles.totopActive]],
  [1241, ['#totop:focus-visible', selectorStyles.totopFocusVisible]],
  [1242, ['#totop .icn', selectorStyles.totopIcn]],
  [1243, ['body.resting #totop', selectorStyles.restingTotopBody]],
]
