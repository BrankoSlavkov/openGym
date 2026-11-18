import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* ----------------------------------------------------------- tab bar ----- */
  /* Nearly opaque, and deliberately so. At the old 72% the page read straight through the bar
     and the labels had to compete with whatever was scrolling behind them — nobody needs to read
     the content under a navigation bar. 94% keeps a hint of movement behind the glass without
     letting text through. The blur is also down from 24px to 10px: this is a fixed element, so
     the WebView recomposites the blurred region on every scroll frame, and on Android that is
     the single most expensive thing on the screen. See @supports below for the no-blur case. */
  tabbar: {
    position: 'fixed',
    insetInlineStart: '0',
    insetInlineEnd: '0',
    bottom: '0',
    zIndex: '50',
    display: 'flex',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    padding: '7px 6px calc(6px + var(--sab))',
    background: stylex.firstThatWorks('color-mix(in srgb,var(--bg-el) 94%,transparent)', 'var(--bg-el)'),
    WebkitBackdropFilter: 'saturate(180%) blur(10px)',
    backdropFilter: 'saturate(180%) blur(10px)',
    borderTop: 'var(--hair) solid var(--sep-op)',
  },
  tabbarLight: { background: 'rgba(249,249,251,.94)' },
  /* 11px: the minimum text size Apple's HIG gives for iOS (11 pt) */
  tabbarButton: {
    flex: '1',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '3px',
    color: 'var(--label-2)',
    fontSize: 'var(--fs-caption2)',
    fontWeight: '500',
    letterSpacing: '.005em',
    paddingTop: '3px',
    transition: 'color var(--fast)',
  },
  /* The inactive tint is semi-transparent, so wherever two strokes cross inside an
     icon (the calendar's hangers over its frame, the divider's caps on its sides)
     the alpha doubled up and the icon read as a stack of loose layers. Carrying the
     fade on the <svg> instead of in the stroke colour flattens the icon first and
     fades it as one shape — and it does that for every icon, not just this one. */
  tabbarIcnButton: {
    fontSize: '1.5625rem',
    '--icon-stroke': '1.65',
    color: 'var(--label)',
  },
  tabbarOnButton: { color: 'var(--acc-ink)' },
  tabbarOnIcnButton: {
    '--icon-stroke': '2',
    color: 'inherit',
    opacity: '1',
  },
  /* A connection problem while the banner is switched off (Settings → Show connection status):
     a dot on the Home tab and on the Settings gear. */
  tabbarTabIc: {
    position: 'relative',
    display: 'inline-flex',
  },
  tabDot: {
    position: 'absolute',
    top: '-1px',
    right: '-3px',
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    background: 'var(--orange)',
    boxShadow: '0 0 0 2px var(--bg-el)',
    pointerEvents: 'none',
  },
  iconbtnTabDot: {
    top: '5px',
    right: '5px',
    boxShadow: '0 0 0 2px var(--bg)',
  },
  tabbarStartButton: { marginTop: '-24px' },
  tabbarStartCirButton: {
    width: '52px',
    height: '52px',
    borderRadius: '50%',
    background: 'var(--acc)',
    color: 'var(--on-acc)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    boxShadow: stylex.firstThatWorks(
      '0 6px 18px -4px color-mix(in srgb,var(--acc) 55%,transparent)',
      '0 6px 18px -4px var(--acc)',
    ),
    transition: 'transform var(--fast) var(--ease)',
  },
  tabbarStartCirButtonActive: { transform: 'scale(.93)' },
  tabbarCirIcnButton: {
    fontSize: '1.625rem',
    '--icon-stroke': '2',
    color: 'inherit',
    opacity: '1',
  },
  tabbarStartSpan: {
    color: 'var(--acc-ink)',
    fontWeight: '600',
  },
  tabbarStartTabTimeButton: { fontVariantNumeric: 'tabular-nums' },
  /* `.cir` is itself a <span>, so the label rules above and below reach it too and
     outrank the `.cir` block — which is how the running state ended up painting an
     orange play glyph onto an orange disc. Both states restate their own colour.
     The disc is orange in either theme, so its glyph is black, not `--on-acc`. */
  tabbarStartCirButton2: { color: 'var(--on-acc)' },
  tabbarRecCirButton: {
    background: 'var(--orange)',
    color: '#000',
    boxShadow: stylex.firstThatWorks(
      '0 6px 18px -4px color-mix(in srgb,var(--orange) 55%,transparent)',
      '0 6px 18px -4px var(--orange)',
    ),
  },
  tabbarStartRecSpan: { color: 'var(--orange-ink)' },
  /* the running clock is read: #ff9500 was 2.1:1 on the light bar */
  tabbarRecCirButtonAfter: {
    content: "''",
    position: 'absolute',
    inset: '0',
    borderRadius: '50%',
    border: '2px solid var(--orange)',
    animation: 'ping 1.9s var(--ease) infinite',
  },
  ping: {
    transform: 'scale(1)',
    opacity: '.7',
  },
  ping2: {
    transform: 'scale(1.45)',
    opacity: '0',
  },
})

export const selectors = [
  [177, ['#tabbar', selectorStyles.tabbar, true]],
  [178, [':root[data-theme="light"] #tabbar', selectorStyles.tabbarLight]],
  [179, ['#tabbar button', selectorStyles.tabbarButton, true]],
  [180, ['#tabbar button .icn', selectorStyles.tabbarIcnButton]],
  [181, ['#tabbar button.on', selectorStyles.tabbarOnButton]],
  [182, ['#tabbar button.on .icn', selectorStyles.tabbarOnIcnButton]],
  [183, ['#tabbar .tab-ic', selectorStyles.tabbarTabIc]],
  [184, ['.tab-dot', selectorStyles.tabDot, true]],
  [185, ['.iconbtn .tab-dot', selectorStyles.iconbtnTabDot]],
  [186, ['#tabbar button.start', selectorStyles.tabbarStartButton]],
  [187, ['#tabbar button.start .cir', selectorStyles.tabbarStartCirButton, true]],
  [188, ['#tabbar button.start:active .cir', selectorStyles.tabbarStartCirButtonActive]],
  [189, ['#tabbar button.start .cir .icn', selectorStyles.tabbarCirIcnButton]],
  [190, ['#tabbar button.start span', selectorStyles.tabbarStartSpan]],
  [191, ['#tabbar button.start .tab-time', selectorStyles.tabbarStartTabTimeButton]],
  [192, ['#tabbar button.start .cir', selectorStyles.tabbarStartCirButton2]],
  [193, ['#tabbar button.start.rec .cir', selectorStyles.tabbarRecCirButton]],
  [194, ['#tabbar button.start.rec span', selectorStyles.tabbarStartRecSpan]],
  [195, ['#tabbar button.start.rec .cir::after', selectorStyles.tabbarRecCirButtonAfter, true]],
  [
    196,
    [
      '@keyframes ping',
      [
        ['0%', selectorStyles.ping],
        ['100%', selectorStyles.ping2],
      ],
    ],
  ],
]
