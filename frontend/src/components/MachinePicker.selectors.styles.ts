import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- machine cards (#923, components/MachinePicker.jsx) ---
     One card per kind of machine: an equipment icon, the name and how many exercises it opens.
     Picked is said twice, by the fill and by the check, never by colour alone. */
  mkGhSecH4: {
    flex: '1',
    margin: '0',
  },
  mkCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    padding: '10px 10px 10px 12px',
    textAlign: 'start',
    borderRadius: 'var(--r-card)',
    background: 'var(--surface)',
    color: 'var(--label)',
    transition: 'background var(--fast),color var(--fast),transform var(--fast) var(--ease)',
  },
  mkCardActive: { transform: 'scale(var(--press-scale-sm))' },
  mkCardFocusVisible: {
    outline: '2px solid var(--acc)',
    outlineOffset: '2px',
  },
  mkIc: {
    flex: 'none',
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--surface-2)',
    color: 'var(--label-2)',
    fontSize: '1.125rem',
    transition: 'background var(--fast),color var(--fast)',
  },
  mkCk: {
    flex: 'none',
    width: '22px',
    height: '22px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: 'inset 0 0 0 1.5px var(--label-4)',
    fontSize: '.875rem',
  },
  mkCardOn: { background: 'var(--acc-soft)' },
  mkCardOnMkIc: {
    background: 'var(--acc-soft)',
    color: 'var(--acc-ink)',
  },
  mkCardOnMkCk: {
    background: 'var(--acc)',
    color: 'var(--on-acc)',
    boxShadow: 'none',
  },
  mkFoot: {
    position: 'sticky',
    bottom: '0',
    padding: '12px 0 4px',
    marginTop: '12px',
    background: 'var(--bg-el)',
  },
  mkFootLight: { background: 'var(--bg)' },
  iconbtnMkNot: {
    color: 'var(--label-3)',
    padding: '8px',
    margin: '-8px 0',
  },
  iconbtnMkNotActive: { color: 'var(--label)' },
  /* In the card view it sits on the picture, under the quick action (or in its place in the Library). */
  exGridItemMkNot: {
    position: 'absolute',
    top: '54px',
    insetInlineEnd: '14px',
    width: '32px',
    height: '32px',
    margin: '0',
    padding: '7px',
    borderRadius: '50%',
    background: 'var(--surface)',
    color: 'var(--label-2)',
  },
  mkCardMkIcReducedMotion: { transition: 'none' },
  mkCardActiveReducedMotion: { transform: 'none' },
})

export const selectors = [
  [911, ['.mk-gh h4.sec', selectorStyles.mkGhSecH4]],
  [912, ['.mk-card', selectorStyles.mkCard, true]],
  [913, ['.mk-card:active', selectorStyles.mkCardActive]],
  [914, ['.mk-card:focus-visible', selectorStyles.mkCardFocusVisible]],
  [915, ['.mk-ic', selectorStyles.mkIc, true]],
  [916, ['.mk-ck', selectorStyles.mkCk, true]],
  [917, ['.mk-card.on', selectorStyles.mkCardOn]],
  [918, ['.mk-card.on .mk-ic', selectorStyles.mkCardOnMkIc]],
  [919, ['.mk-card.on .mk-ck', selectorStyles.mkCardOnMkCk]],
  [920, ['.mk-foot', selectorStyles.mkFoot]],
  [921, [':root[data-theme="light"] .mk-foot', selectorStyles.mkFootLight]],
  [922, ['.iconbtn.mk-not', selectorStyles.iconbtnMkNot]],
  [923, ['.iconbtn.mk-not:active', selectorStyles.iconbtnMkNotActive]],
  [924, ['.ex-grid .item>.mk-not', selectorStyles.exGridItemMkNot]],
  [
    925,
    [
      '@media (prefers-reduced-motion:reduce)',
      [
        ['.mk-card,.mk-ic', selectorStyles.mkCardMkIcReducedMotion],
        ['.mk-card:active', selectorStyles.mkCardActiveReducedMotion],
      ],
    ],
  ],
]
